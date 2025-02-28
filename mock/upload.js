import multer from 'multer';
import path from 'path';

// const storage = multer.diskStorage({
//   destination: './uploads/',
//   filename: (req, file, cb) => {
//     cb(null, path.parse(file.originalname).name + '-' + Date.now() + path.extname(file.originalname));
//   },
// });

const storage = multer.diskStorage({
  destination: './uploads/',
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 1000000 }, // Limit file size to 1MB
  fileFilter: (req, file, cb) => {
    checkFileType(file, cb);
  },
}).single('image');

function checkFileType(file, cb) {
  const filetypes = /jpeg|jpg|png|gif/;
  const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = filetypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb('Error: Images Only!');
  }
}

export default [
  {
    url: '/api/upload',
    method: 'post',
    rawResponse: async (req, res) => {
      upload(req, res, (err) => {
        if (err) {
          res.statusCode = 400;
          res.end(JSON.stringify({ message: err }));
        } else {
          if (req.file == undefined) {
            res.statusCode = 400;
            res.end(JSON.stringify({ message: 'Error: No File Selected!' }));
          } else {
            res.statusCode = 200;
            res.end(JSON.stringify({ message: `File Uploaded: ${req.file.filename}` }));
          }
        }
      });
    },
  },
];