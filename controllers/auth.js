const { validationResult } = require("express-validator");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/user");

// POST /auth/signup to create a new user
exports.signup = (req, res, next) => {
  // validate request data
  const error = validationResult(req);
  if (!error.isEmpty()) {
    error.statusCode = 422;
    error.message = "Validation failed.";
    error.data = error.array();
    throw error;
  }
  // extract data from request
  const email = req.body.email;
  const password = req.body.password;
  const name = req.body.name;

  // hash password and create user
  bcrypt
    .hash(password, 12)
    .then((hashedPw) => {
      const user = new User({
        email: email,
        password: hashedPw,
        name: name,
      });
      return user.save();
    })
    .then((result) => {
      res.status(201).json({ message: "User created!", userId: result._id });
    })
    .catch((err) => {
      if (!err.statusCode) {
        err.statusCode = 500;
      }
      next(err);
    });
};

exports.login = (req, res, next) => {
  // extract data from request
  const email = req.body.email;
  const password = req.body.password;
  let loadedUser;

  // find user and verify password
  User.findOne({ email: email })
    .then((user) => {
      // check if user exists
      if (!user) {
        const error = new Error("A user with this email could not be found.");
        error.statusCode = 401;
        throw error;
      }

      loadedUser = user;
      // compare passwords
      return bcrypt.compare(password, user.password);
    })
    .then((isEqual) => {
      // check if password is correct
      if (!isEqual) {
        const error = new Error("Wrong password!");
        error.statusCode = 401;
        throw error;
      }

      // generate JWT token
      const token = jwt.sign(
        {
          email: loadedUser.email,
          userId: loadedUser._id.toString(),
        },
        "somesecretkey",
        { expiresIn: "1h" }
      );

      // send response with token
      res
        .status(200)
        .json({
          message: "Login successful!",
          userId: loadedUser._id,
          token: token,
        });
    })
    .catch((err) => {
      if (!err.statusCode) {
        err.statusCode = 500;
      }
      next(err);
    });
};
