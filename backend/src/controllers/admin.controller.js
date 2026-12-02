import cloudinary from "../config/cloud.js";
import {Product} from "../models/product.model.js";
import {Order} from "../models/order.model.js";
import {User} from "../models/user.model.js";
import { Readable } from "stream";



export async function createProduct(req, res) {
    try {
        const { name, description, price, stock, category } = req.body;

        if (
            !name ||
            price === undefined ||
            stock === undefined ||
            !category
        ) {
            return res.status(400).json({
                message: "All required fields must be provided",
            });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                message: "At least one image is required",
            });
        }

        if (req.files.length > 3) {
            return res.status(400).json({
                message: "Maximum of 3 images allowed",
            });
        }

        // Upload all selected images to Cloudinary.
        const uploadResults = await Promise.all(
            req.files.map((file) => uploadToCloudinary(file))
        );

        const imageURLs = uploadResults.map(
            (result) => result.secure_url
        );

        const product = await Product.create({
            name,
            description: description || "",
            price: parseFloat(price),
            stock: parseInt(stock, 10),
            category,
            images: imageURLs,
        });

        return res.status(201).json(product);

    } catch (error) {
        console.error("Error creating product:", error);

        return res.status(500).json({
            message: "Something went wrong",
            error: error.message,
        });
    }
}


export async function getAllProducts(req, res) {
    try {
        const products = await Product.find().sort({
            createdAt: -1,
        });

        return res.status(200).json(products);

    } catch (error) {
        console.error("Error getting products:", error);

        return res.status(500).json({
            message: "Something went wrong",
            error: error.message,
        });
    }
}

export async function getAllOrders(_, res) {
    try {
        const orders = await Order.find()
            .populate("user", "name email")
            .populate("orderItems.product")
            .sort({ createdAt: -1 });

        res.status(200).json({ orders });
    } catch (error) {
        console.error("Error in getAllOrders controller:", error);
        res.status(500).json({ error: "Internal server error" });
    }
}



export async function updateProduct(req, res) {
    try {
        const { id } = req.params;
        const { name, description, price, stock, category } = req.body;

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        if (name !== undefined) product.name = name;
        if (description !== undefined) product.description = description;
        if (price !== undefined) product.price = parseFloat(price);
        if (stock !== undefined) product.stock = parseInt(stock, 10);
        if (category !== undefined) product.category = category;

        if (req.files?.length) {
            const existingImages = product.images || [];

            if (existingImages.length + req.files.length > 3) {
                return res.status(400).json({
                    message: "Maximum of 3 images allowed",
                });
            }

            const uploadResults = await Promise.all(
                req.files.map((file) => uploadToCloudinary(file))
            );

            const newImageURLs = uploadResults.map(
                (result) => result.secure_url
            );

            product.images = [
                ...existingImages,
                ...newImageURLs,
            ];
        }

        await product.save();

        return res.status(200).json(product);

    } catch (error) {
        console.error("Error updating product:", error);

        return res.status(500).json({
            message: "Something went wrong",
            error: error.message,
        });
    }
}



export async function updateOrder(req, res) {
    try{
        const { orderId } = req.params;
        const { status } = req.body;

        if (!["pending", "shipped", "delivered"].includes(status)) {
            return res.status(400).json({message:"something went wrong"})
        }

        const order = await Order.findById(orderId);
        if(!order) {
            return res.status(400).json({message:"no order with id is found"})
        }

        order.status = status;

        if (status === "shipped" && !order.shippedAt) {
            order.shippedAt = new Date();
        }

        if (status === "delivered" && !order.deliveredAt) {
            order.deliveredAt = new Date();
        }

        await order.save();
        res.status(200).json({message: "success", order});

    } catch (error) {
        console.error("error updating order", error);
        res.status(500).json({message:"something went wrong"})
    }
}

export async function getAllCustos(_, res) {
    try{
        const custos = await User.find().sort({createdAt: -1});
        res.status(200).json({custos});

    } catch (error) {
        console.error("error getting custos", error);
        res.status(500).json({message:"something went wrong"})
    }
}

export async function getStats(req, res) {
    try{
        const totalOrders = await Order.countDocuments();

        const revenueResult = await Order.aggregate([
            {
                $group: {
                    _id: null,
                    total: {$sum: "$totalPrice"},
                },
            },
        ]);

        const totalRevenue = revenueResult[0]?.total || 0;
        const totalCustos = await User.countDocuments();

        const totalProducts = await Product.countDocuments();

        res.status(200).json({
            totalRevenue,
            totalCustos,
            totalProducts,
            totalOrders
        });

    } catch (error) {
        console.error("error getting stats", error);
        res.status(500).json({message:"something went wrong"})
    }
}

const uploadToCloudinary = (file) => {
    return new Promise((resolve, reject) => {
        if (!file?.buffer) {
            return reject(new Error("Uploaded image buffer is missing."));
        }

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "ecommerce-products",
                resource_type: "image",
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                resolve(result);
            }
        );

        Readable.from(file.buffer).pipe(stream);
    });
};

export async function deleteProduct(req, res) {
    try {
        const { id } = req.params;

        const product = await Product.findByIdAndDelete(id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        return res.status(200).json({
            message: "Product deleted successfully"
        });

    } catch (error) {
        console.error("Delete product error:", error);

        return res.status(500).json({
            message: "Failed to delete product",
            error: error.message
        });
    }
}