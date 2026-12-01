
import { MongoClient } from "mongodb";
import "dotenv/config";

const {
    MONGODB_URI,
    SOURCE_DB,
    TARGET_DB,
} = process.env;

if (!MONGODB_URI || !SOURCE_DB || !TARGET_DB) {
    throw new Error(
        "Missing MONGODB_URI, SOURCE_DB, or TARGET_DB environment variable"
    );
}

if (SOURCE_DB === TARGET_DB) {
    throw new Error("Source and target databases must be different");
}

const client = new MongoClient(MONGODB_URI);

const BATCH_SIZE = 500;
const STATE_ID = "database-mirror";

async function initialSync(sourceDb, targetDb) {
    const stateCollection = targetDb.collection("_mirror_state");

    const state = await stateCollection.findOne({
        _id: STATE_ID,
    });

    // Only perform the initial copy once.
    if (state?.initialSyncComplete) {
        console.log("Initial synchronization already completed.");
        return;
    }

    console.log("Starting initial database copy...");

    const collections = await sourceDb.listCollections(
        {},
        { nameOnly: true }
    ).toArray();

    for (const collectionInfo of collections) {
        const collectionName = collectionInfo.name;

        if (collectionName.startsWith("system.")) {
            continue;
        }

        console.log(`Copying collection: ${collectionName}`);

        const sourceCollection = sourceDb.collection(collectionName);
        const targetCollection = targetDb.collection(collectionName);

        // Clear old target documents so it matches the source.
        await targetCollection.deleteMany({});

        const cursor = sourceCollection.find();

        let batch = [];

        for await (const document of cursor) {
            batch.push(document);

            if (batch.length >= BATCH_SIZE) {
                await targetCollection.insertMany(batch, {
                    ordered: false,
                });

                batch = [];
            }
        }

        if (batch.length > 0) {
            await targetCollection.insertMany(batch, {
                ordered: false,
            });
        }
    }

    await stateCollection.updateOne(
        { _id: STATE_ID },
        {
            $set: {
                initialSyncComplete: true,
                syncedAt: new Date(),
            },
        },
        { upsert: true }
    );

    console.log("Initial database copy completed.");
}

async function startMirror(sourceDb, targetDb) {
    const stateCollection = targetDb.collection("_mirror_state");

    const state = await stateCollection.findOne({
        _id: STATE_ID,
    });

    const options = {
        fullDocument: "updateLookup",
    };

    if (state?.resumeToken) {
        options.resumeAfter = state.resumeToken;
    }

    const changeStream = sourceDb.watch(
        [
            {
                $match: {
                    operationType: {
                        $in: ["insert", "update", "replace", "delete"],
                    },
                },
            },
        ],
        options
    );

    console.log("Watching for database changes...");

    try {
        for await (const change of changeStream) {
            const collectionName = change.ns?.coll;

            if (!collectionName || collectionName.startsWith("system.")) {
                continue;
            }

            const targetCollection = targetDb.collection(collectionName);
            const id = change.documentKey._id;

            if (change.operationType === "delete") {
                await targetCollection.deleteOne({ _id: id });
            } else if (change.fullDocument) {
                await targetCollection.replaceOne(
                    { _id: id },
                    change.fullDocument,
                    { upsert: true }
                );
            }

            // Save the resume token only after applying the change.
            await stateCollection.updateOne(
                { _id: STATE_ID },
                {
                    $set: {
                        resumeToken: change._id,
                        lastSyncedAt: new Date(),
                    },
                },
                { upsert: true }
            );

            console.log(
                `Mirrored ${change.operationType}: ${collectionName}`
            );
        }
    } finally {
        await changeStream.close();
    }
}

async function main() {
    try {
        await client.connect();

        const sourceDb = client.db(SOURCE_DB);
        const targetDb = client.db(TARGET_DB);

        console.log(`Source database: ${SOURCE_DB}`);
        console.log(`Target database: ${TARGET_DB}`);

        await initialSync(sourceDb, targetDb);
        await startMirror(sourceDb, targetDb);

    } catch (error) {
        console.error("Database mirror failed:", error);
        process.exitCode = 1;
    } finally {
        await client.close();
    }
}

main();
