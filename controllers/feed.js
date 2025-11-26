// import dependencies
const { validationResult } = require("express-validator");
const mongoose = require("mongoose");

// import post models
const Post = require("../models/posts");
const User = require("../models/user");
// import utilities
const clearImage = require("../utils/clearImage");
// import socket.io instance
const socket = require('../socket');

// define constants
const ITEMS_PER_PAGE = 2;

// GET /feed/posts to fetch all posts
exports.getPosts = (req, res, next) => {
  const currentPage = req.query.page || 1;
  let totalItems;

  Post.countDocuments()
    .then((count) => {
      totalItems = count;

      return Post.find()
        .populate("creator")
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * ITEMS_PER_PAGE)
        .limit(ITEMS_PER_PAGE);
    })
    .then((posts) => {
      res.status(200).json({
        posts: posts,
        message: "Fetched posts successfully.",
        totalItems: totalItems,
      });
    })
    .catch((err) => {
      // error handling
      if (!err.statusCode) {
        err.statusCode = 500;
      }
      next(err);
    });
};

// POST /feed/post to create a post
exports.createPost = (req, res, next) => {
  // validate request data
  const error = validationResult(req);
  if (!error.isEmpty()) {
    error.statusCode = 422;
    error.message = "Entered data is incorrect.";
    throw error;
  }

  // check if image file is provided
  if (!req.file) {
    const error = new Error("No image provided.");
    error.statusCode = 422;
    throw error;
  }

  // extract data from request
  const title = req.body.title;
  const content = req.body.content;
  const imageUrl = req.file.path.replace(/\\/g, "/");
  let creator;

  // create post object by post model
  const post = new Post({
    title: title,
    content: content,
    imageUrl: imageUrl,
    creator: req.userId,
  });

  // store post in mongo database
  post
    .save()
    .then((result) => {
      return User.findById(req.userId);
    })
    .then((user) => {
      // associate post with user
      creator = user;
      user.posts.push(post);
      return user.save();
    })
    .then((result) => {
      // emit socket.io event to notify clients about new post
      const io = socket.getIO();
      io.emit('posts', {
        action: 'create',
        post: post
      })

      res.status(201).json({
        message: "Post created successfully!",
        post: post,
        creator: creator,
      });
    })
    .catch((err) => {
      // error handling
      if (!err.statusCode) {
        err.statusCode = 500;
      }
      next(err);
    });
};

// GET /feed/post/:postId to fetch a single post by id
exports.getPost = (req, res, next) => {
  const postId = req.params.postId;

  // find post by _id in mongo database
  Post.findOne({ _id: mongoose.Types.ObjectId(postId) })
    .then((post) => {
      // if post not found, throw 404 error
      if (!post) {
        let error = new Error("Could not find post.");
        error.statusCode = 404;
        throw error; // jump to catch block
      }

      // fetched post successfully
      res.status(200).json({ message: "Post fetched.", post: post });
    })
    .catch((err) => {
      // error handling
      if (!err.statusCode) {
        err.statusCode = 500;
      }
      next(err);
    });
};

// PUT /feed/post/:postId to update a post
exports.updatePost = (req, res, next) => {
  const postId = req.params.postId;

  // validate request data
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const error = new Error("Validation failed, entered data is incorrect.");
    error.statusCode = 422;
    throw error;
  }

  // extract data from request
  const title = req.body.title;
  const content = req.body.content;
  let imageUrl = req.body.image;

  // check if new image file is provided
  if (req.file) {
    imageUrl = req.file.path.replace(/\\/g, "/");
  }
  // validate image url
  if (!imageUrl) {
    const error = new Error("No file picked.");
    error.statusCode = 422;
    throw error;
  }

  // find post by id and update
  Post.findById(postId)
    .populate("creator")
    .then((post) => {
      // if post not found, throw 404 error
      if (!post) {
        const error = new Error("Could not find post.");
        error.statusCode = 404;
        throw error;
      }

      // check if logged in user is the creator of the post
      if (req.userId.toString() !== post.creator.toString()) {
        const error = new Error("Not authorized!");
        error.statusCode = 403;
        throw error;
      }

      // delete old image if new image is provided
      if (imageUrl !== post.imageUrl) {
        clearImage(post.imageUrl);
      }
      // update post data
      post.title = title;
      post.imageUrl = imageUrl;
      post.content = content;
      return post.save();
    })
    .then((result) => {
      // emit socket.io event to notify clients about updated post
      const io = socket.getIO();
      io.emit('posts', {
        action: 'update',
        post: result
      })

      res.status(200).json({ message: "Post updated!", post: result });
    })
    .catch((err) => {
      if (!err.statusCode) {
        err.statusCode = 500;
      }
      next(err);
    });
};

exports.deletePost = (req, res, next) => {
  const postId = req.params.postId;

  // find post by id
  Post.findById(postId)
    .then((post) => {
      // if post not found, throw 404 error
      if (!post) {
        const error = new Error("Could not find post.");
        error.statusCode = 404;
        throw error;
      }

      // check if logged in user is the creator of the post
      if (req.userId.toString() !== post.creator.toString()) {
        const error = new Error("Not authorized!");
        error.statusCode = 403;
        throw error;
      }

      // delete image associated with the post
      clearImage(post.imageUrl);
      // delete post from database
      return Post.findByIdAndDelete(postId);
    })
    .then((result) => {
      return User.findById(req.userId);
    })
    .then((user) => {
      // delete post in user 
      user.posts.pull(postId); // delete a element of array in mongoose
      return user.save();
    })
    .then(() => {
      const io = socket.getIO();
      io.emit('posts', {
        action: 'delete',
        post: postId
      })

      res.status(200).json({ message: "Post deleted." });
    })
    .catch((err) => {
      if (!err.statusCode) {
        err.statusCode = 500;
      }
      next(err);
    });
};
