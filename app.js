const express = require("express");
const bodyParser = require("body-parser");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const feedRoutes = require("./routes/feed");
const authRoutes = require("./routes/auth");
const { Socket } = require("socket.io");

const app = express();

// configure multer for file upload handling
const fileStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'images');
    },
    filename: (req, file, cb) => {
        cb(null, uuidv4());
    }
})

// filter to accept only certain file types
const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'image/png' || file.mimetype === 'image/jpg' || file.mimetype === 'image/jpeg') {
        cb(null, true);
    } else {
        cb(null, false);
    }
}

// app.use(bodyParser.urlencoded()); // x-www-form-urlencoded <form>
app.use(bodyParser.json()); // application/json
app.use('/images', express.static(path.join(__dirname, 'images'))); // /images/filename.png -> images folder
app.use(multer({ storage: fileStorage, fileFilter: fileFilter }).single('image')); // 'image' is the name of the form field

// set CORS headers to allow cross-origin requests
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "OPTIONS, GET, POST, PUT, PATCH, DELETE"
  );
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  next();
});

// /feed to handle feed related routes
app.use("/feed", feedRoutes);

// /auth to handle authentication related routes
app.use("/auth", authRoutes);

// error handling middleware
app.use((error, req, res, next) => {
    const status = error.statusCode || 500;
    const message = error.message;
    const data = error.data;

    if (data) {
      res.status(status).json({ message: message, data: data });
    }

    res.status(status).json({ message: message });
})

// connect to MongoDB and start the server
mongoose
  .connect(
    "mongodb+srv://turgn123_db_user:trung1003@cluster0.6v0iwo1.mongodb.net/restApi?retryWrites=true&w=majority&appName=Cluster0"
  )
  .then(() => {
    const server =app.listen(8080);
    const io = require('./socket').init(server); // initialize socket.io with the server

    // listen for client connections
    io.on('connection', Socket => {
      console.log('Client connected');
    })
  })
  .catch((err) => {
    console.log(err);
  });
