
import multer from "multer";
import path from "path";

const storage = multer.memoryStorage();

const allowedTypes = /\.(jpg|jpeg|png|webp)$/i;

const fileFilter = (req, file, cb) => {
    const extname = allowedTypes.test(
        path.extname(file.originalname).toLowerCase()
    );

    const mimetype = /^image\/(jpeg|png|webp)$/i.test(file.mimetype);

    if (extname && mimetype) {
        return cb(null, true);
    }

    cb(new Error("Only JPG, JPEG, PNG, and WEBP images are allowed."));
};

export const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 3,
    },
});
