
import { requireAuth } from "@clerk/express";
import { User } from "../models/user.model.js";
import { ENV } from "../config/env.js";

export const protectedRoute = [
    requireAuth(),
    async (req, res, next) => {
        try {
            const clerkId = req.auth().userId;

            if (!clerkId) {
                return res.status(403).json({
                    message: "Not authorized, invalid token",
                });
            }

            const user = await User.findOne({ clerkId });

            if (!user) {
                return res.status(404).json({
                    message: "User not found",
                });
            }

            req.user = user;
            next();
        } catch (error) {
            console.error("Error in protectedRoute:", error);

            return res.status(500).json({
                message: "Internal Server Error",
                error: error.message,
            });
        }
    },
];

export const adminOnly = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            message: "Not authorized, admin only",
        });
    }

    if (req.user.email !== ENV.ADMIN_EMAIL) {
        return res.status(403).json({
            message: "Not authorized, admin only",
        });
    }

    next();
};
