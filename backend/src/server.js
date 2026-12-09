
import express from "express";
import path from "path";
import { ENV } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { clerkMiddleware } from "@clerk/express";
import { serve } from "inngest/express";
import { functions, inngest } from "./config/inngest.js";
import cors from "cors";
import { Webhook } from "svix";
import { fileURLToPath } from "url";
import fs from "fs";

import adminRoute from "./routes/admin.route.js";
import userRoute from "./routes/user.route.js";
import ordersRoute from "./routes/orders.route.js";
import reviewRoute from "./routes/reviews.route.js";
import productRoute from "./routes/product.route.js";
import cartRoute from "./routes/cart.route.js";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Frontend build directory
const adminPath = path.resolve(__dirname, "../../admin/dist");
const indexPath = path.join(adminPath, "index.html");

// Frontend diagnostics
console.log("=== FRONTEND DIAGNOSTICS ===");
console.log("NODE_ENV:", ENV.NODE_ENV);
console.log("Current directory:", process.cwd());
console.log("Server directory:", __dirname);
console.log("Admin path:", adminPath);
console.log("Admin directory exists:", fs.existsSync(adminPath));
console.log("Index exists:", fs.existsSync(indexPath));

const assetsPath = path.join(adminPath, "assets");

console.log("Assets directory exists:", fs.existsSync(assetsPath));

if (fs.existsSync(assetsPath)) {
    console.log("Asset files:", fs.readdirSync(assetsPath));
}

console.log("=== END DIAGNOSTICS ===");

console.log(
    "Clerk secret configured:",
    Boolean(process.env.CLERK_SECRET_KEY)
);

// Middleware
const allowedOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://ecommerce-qbu22.sevalla.app"
];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            console.log("Blocked by CORS:", origin);
            callback(new Error("Not allowed by CORS"));
        }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(
    clerkMiddleware({
        secretKey: process.env.CLERK_SECRET_KEY,
        publishableKey: process.env.CLERK_PUBLISHABLE_KEY,
        signInUrl: "/login"
    })
);

// Clerk webhook
app.post(
    "/api/webhooks/clerk",
    express.raw({ type: "application/json" }),
    async (req, res) => {
        try {
            const wh = new Webhook(process.env.CLERK_WEBHOOK_SECRET);

            const event = wh.verify(req.body, {
                "svix-id": req.headers["svix-id"],
                "svix-timestamp": req.headers["svix-timestamp"],
                "svix-signature": req.headers["svix-signature"]
            });

            console.log("Clerk webhook received:", event.type);

            if (event.type === "user.created") {
                await inngest.send({
                    name: "webhook-integration/user.created",
                    data: event.data
                });
            }

            if (event.type === "user.deleted") {
                await inngest.send({
                    name: "webhook-integration/user.deleted",
                    data: event.data
                });
            }

            res.status(200).json({ success: true });

        } catch (error) {
            console.error("Clerk webhook error:", error);
            res.status(400).json({ error: "Invalid webhook" });
        }
    }
);

// Request body parser
app.use(express.json());

// Inngest
app.use(
    "/api/inngest",
    serve({
        client: inngest,
        functions: functions
    })
);

// API routes
app.use("/api/admin", adminRoute);
app.use("/api/users", userRoute);
app.use("/api/orders", ordersRoute);
app.use("/api/products", productRoute);
app.use("/api/reviews", reviewRoute);
app.use("/api/cart", cartRoute);

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        message: "Success"
    });
});

// Serve frontend files in production
const isProduction =
    String(ENV.NODE_ENV).trim().toLowerCase() === "production";

console.log("Is production:", isProduction);

if (isProduction) {
    console.log("Registering frontend routes...");

    console.log("Frontend index exists:", fs.existsSync(indexPath));

    app.use(express.static(adminPath));

    app.use((req, res, next) => {
        if (
            req.method !== "GET" ||
            req.path.startsWith("/api/") ||
            !req.accepts("html")
        ) {
            return next();
        }

        res.sendFile(indexPath);
    });
}

// Start server
const startServer = async () => {
    try {
        await connectDB();

        app.listen(ENV.PORT, () => {
            console.log("Server started on port", ENV.PORT);
        });

    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
};

startServer();
