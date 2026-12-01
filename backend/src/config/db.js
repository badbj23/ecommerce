import mongoose from "mongoose";
import { ENV } from "./env.js";

export const connectDB = async () => {
    try {
        // Reuse existing connection only if it targets ecommerce
        if (mongoose.connection.readyState === 1) {
            if (mongoose.connection.name !== "ecommerce") {
                throw new Error(
                    `Wrong MongoDB database: ${mongoose.connection.name}`
                );
            }

            return mongoose.connection;
        }

        const conn = await mongoose.connect(ENV.DB_URL, {
            dbName: "ecommerce",
        });

        console.log("MongoDB connected successfully");
        console.log("Host:", conn.connection.host);
        console.log("Database:", conn.connection.name);

        return conn.connection;

    } catch (error) {
        console.error("MongoDB Connection Error:", error);
        throw error;
    }
};