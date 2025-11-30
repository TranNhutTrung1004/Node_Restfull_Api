const express = require("express");
const bodyParser = require("body-parser");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const { v4: uuidv4 } = require("uuid");
const { graphqlHTTP } = require("express-graphql");

const graphqlSchema = require("./graphql/schema");
const graphqlResolver = require("./graphql/resolver");
const isAuth = require("./middlewares/is_auth");
const { clear } = require("console");

const app = express();

// configure multer for file upload handling
const fileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "images");
  },
  filename: (req, file, cb) => {
    cb(null, uuidv4());
  },
});

// filter to accept only certain file types
const fileFilter = (req, file, cb) => {
  if (
    file.mimetype === "image/png" ||
    file.mimetype === "image/jpg" ||
    file.mimetype === "image/jpeg"
  ) {
    cb(null, true);
  } else {
    cb(null, false);
  }
};

// app.use(bodyParser.urlencoded()); // x-www-form-urlencoded <form>
app.use(bodyParser.json()); // application/json
app.use("/images", express.static(path.join(__dirname, "images"))); // /images/filename.png -> images folder
app.use(
  multer({ storage: fileStorage, fileFilter: fileFilter }).single("image")
); // 'image' is the name of the form field

// set CORS headers to allow cross-origin requests
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "OPTIONS, GET, POST, PUT, PATCH, DELETE"
  );
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// app.use(isAuth);

// helper function to save new image and delete old image files if update new image
app.put("/post-image", isAuth, (req, res, next) => {
  if (!req.auth) {
    return res.status(401).json({ message: "Not authenticated!" });
  }

  if (!req.file) {
    return res.status(200).json({ message: "No file provided!" });
  }

  if (req.body.oldPath) {
    clearImage(req.body.oldPath);
  }
  
  return res
    .status(201)
    .json({
      message: "File stored.",
      filePath: req.file.path.replace(/\\/g, "/"),
    });
});

app.use(
  "/graphql",
  graphqlHTTP({
    schema: graphqlSchema,
    rootValue: graphqlResolver,
    graphiql: true,
    customFormatErrorFn(err) {
      if (!err.originalError) {
        return err;
      }

      const data = err.originalError.data;
      const message = err.message || "An error occurred.";
      const code = err.originalError.statusCode || 500;

      return { message: message, status: code, data: data };
    },
  })
);

// error handling middleware
app.use((error, req, res, next) => {
  const status = error.statusCode || 500;
  const message = error.message;
  const data = error.data;

  if (data) {
    res.status(status).json({ message: message, data: data });
  }

  res.status(status).json({ message: message });
});

// connect to MongoDB and start the server
mongoose
  .connect(
    "mongodb+srv://turgn123_db_user:trung1003@cluster0.6v0iwo1.mongodb.net/message?retryWrites=true&w=majority&appName=Cluster0"
  )
  .then(() => {
    app.listen(8080);
    // const io = require('./socket').init(server); // initialize socket.io with the server

    // // listen for client connections
    // io.on('connection', Socket => {
    //   console.log('Client connected');
    // })
  })
  .catch((err) => {
    console.log(err);
  });
