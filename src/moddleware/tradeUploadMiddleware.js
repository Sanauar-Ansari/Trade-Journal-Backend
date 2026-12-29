
const multer = require('multer');
const path = require('path');

const allowedExtensions = ['.csv','.xlsx','.html','.htm'];

const upload = multer({storage: multer.memoryStorage(),
    limits: {fileSize: 5 * 1024 * 1024,files: 1},
    fileFilter: (req, file, cb) => {
        const extension = path.extname(
            file.originalname
        ).toLowerCase();

        if (!allowedExtensions.includes(extension)) {
            return cb(new Error('Unsupported file format'));
        }

        cb(null, true);
    }
});

const uploadTradeFile = (req, res, next) => {
    upload.single('file')(req, res, (error) => {
        if (error) {
            return res.status(
                error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
            ).json({
                success: false,
                message: error.message
            });
        }

        next();
    });
};

module.exports = { uploadTradeFile };
