const bcrypt = require("bcryptjs");
const validator = require("validator");
const jwt = require("jsonwebtoken");

const User = require("../models/user");
const Post = require("../models/posts");
const clearImage = require("../utils/clearImage");

module.exports = {
  post: async function ({ _id }, req) {
    if (!req.auth) {
      const error = new Error("Not authenticated!");
      error.code = 401;
      throw error;
    }

    const post = await Post.findById(_id).populate("creator");
    if (!post) {
      const error = new Error("No post found!");
      error.code = 404;
      throw error;
    }

    return {
      ...post._doc,
      _id: post._id.toString(),
      createdAt: post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
    }
  },
  
  // posts resolver to fetch all posts
  posts: async function ({ page }, req) {
    if (!req.auth) {
      const error = new Error("Not authenticated!");
      error.code = 401;
      throw error;
    }

    if (!page) {
      page = 1;
    }

    const perPage = 4;
    const totalPosts = await Post.find().countDocuments();
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * perPage)
      .limit(perPage)
      .populate("creator");

    return {
      posts: posts.map((post) => {
        return {
          ...post._doc,
          _id: post._id.toString(),
          createdAt: post.createdAt.toISOString(),
          updatedAt: post.updatedAt.toISOString(),
        };
      }),
      totalPosts: totalPosts,
      page: page,
      maxPage: Math.ceil(totalPosts / perPage),
    };
  },

  // createUser resolver to register a new user
  createUser: async function ({ userInput }, req) {
    //   const email = args.userInput.email;

    // validate user input by library 'validator'
    let errors = [];
    if (!validator.isEmail(userInput.email)) {
      errors.push({ message: "E-Mail is invalid." });
    }

    if (validator.isEmpty(userInput.name)) {
      errors.push({ message: "name is required." });
    }

    if (
      validator.isEmpty(userInput.password) ||
      !validator.isLength(userInput.password, { min: 5 })
    ) {
      errors.push({ message: "password too short!" });
    }

    if (errors.length > 0) {
      const error = new Error("invalid input");
      error.data = errors;
      error.statusCode = 422;
      throw error;
    }

    // handle user creation
    const existingUser = await User.findOne({ email: userInput.email });
    if (existingUser) {
      const error = new Error("User exists already!");
      throw error;
    }
    const hashedPw = await bcrypt.hash(userInput.password, 12);
    const user = new User({
      email: userInput.email,
      name: userInput.name,
      password: hashedPw,
    });
    const createdUser = await user.save();
    return { ...createdUser._doc, _id: createdUser._id.toString() };
  },

  // createPost resolver to create a new post
  createPost: async function ({ title, content, imageUrl }, req) {
    const errors = [];
    if (!req.auth) {
      const error = new Error("Not authenticated!");
      error.code = 401;
      throw error;
    }

    // validate input
    if (validator.isEmpty(title) || !validator.isLength(title, { min: 5 })) {
      errors.push({ message: "Title is invalid." });
    }
    if (
      validator.isEmpty(content) ||
      !validator.isLength(content, { min: 5 })
    ) {
      errors.push({ message: "Content is invalid." });
    }
    if (errors.length > 0) {
      const error = new Error("Invalid input.");
      error.data = errors;
      error.code = 422;
      throw error;
    }

    // find user by id
    const user = await User.findById(req.userId);
    if (!user) {
      const error = new Error("Invalid user.");
      error.code = 401;
      throw error;
    }

    // create new post and save to database
    const post = new Post({
      title: title,
      content: content,
      imageUrl: imageUrl,
      creator: user,
    });
    const createdPost = await post.save();

    // associate post with user
    user.posts.push(createdPost);
    await user.save();

    // return created post data
    return {
      ...createdPost._doc,
      _id: createdPost._id.toString(),
      createdAt: createdPost.createdAt.toISOString(),
      updatedAt: createdPost.updatedAt.toISOString(),
    };
  },

  // updatePost resolver to update an existing post
  updatePost: async function ({ _id, title, content, imageUrl }, req) {
    if (!req.auth) {
      const error = new Error("Not authenticated!");
      error.code = 401;
      throw error;
    }

    const post = await Post.findById(_id).populate("creator");
    if (!post) {
      const error = new Error("No post found!");
      error.code = 404;
      throw error;
    }

    if (post.creator._id.toString() !== req.userId.toString()) {
      const error = new Error("Not authorized!");
      error.code = 403;
      throw error;
    }

    const errors = [];
    if (!req.auth) {
      const error = new Error("Not authenticated!");
      error.code = 401;
      throw error;
    }

    // validate input
    if (validator.isEmpty(title) || !validator.isLength(title, { min: 5 })) {
      errors.push({ message: "Title is invalid." });
    }
    if (
      validator.isEmpty(content) ||
      !validator.isLength(content, { min: 5 })
    ) {
      errors.push({ message: "Content is invalid." });
    }
    if (errors.length > 0) {
      const error = new Error("Invalid input.");
      error.data = errors;
      error.code = 422;
      throw error;
    }

    post.title = title;
    post.content = content;
    post.imageUrl = imageUrl;
    const updatedPost = await post.save();

    return {
      ...updatedPost._doc,
      _id: updatedPost._id.toString(),
      createdAt: updatedPost.createdAt.toISOString(),
      updatedAt: updatedPost.updatedAt.toISOString(),
    }
  },

  deletePost: async function ({ _id }, req) {
    if (!req.auth) {
      const error = new Error("Not authenticated!");
      error.code = 401;
      throw error;
    }

    const post = await Post.findById(_id).populate("creator");
    if (!post) {
      const error = new Error("No post found!");
      error.code = 404;
      throw error;
    }

    if (post.creator._id.toString() !== req.userId.toString()) {
      const error = new Error("Not authorized!");
      error.code = 403;
      throw error;
    }

    clearImage(post.imageUrl);
    await Post.findByIdAndRemove(_id);

    const user = await User.findById(req.userId);
    user.posts.pull(_id);
    await user.save();

    return true;
  },

  // login resolver to authenticate user and return JWT token
  login: async function ({ email, password }) {
    let errors = [];

    // validate input
    if (!validator.isEmail(email)) {
      errors.push({ message: "Email is invalid." });
    }

    if (validator.isEmpty(password)) {
      errors.push({ message: "Password is required." });
    }

    if (errors.length > 0) {
      const error = new Error("invalid input");
      error.data = errors;
      error.statusCode = 422;
      throw error;
    }

    // find user by email
    const user = await User.findOne({ email: email });
    if (!user) {
      const error = new Error("User not found.");
      error.statusCode = 401;
      throw error;
    }

    const isEqual = await bcrypt.compare(password, user.password);

    // check password
    if (!isEqual) {
      const error = new Error("Wrong password.");
      error.statusCode = 401;
      throw error;
    }

    // generate JWT token
    const token = jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
      },
      "somesupersecretsecret",
      { expiresIn: "1h" }
    );

    return { token: token, userId: user._id.toString() };
  },

  // user resolver to fetch authenticated user's data
  user: async function (args, req) {
    if (!req.auth) {
      const error = new Error("Not authenticated!");
      error.code = 401;
      throw error;
    }

    const user = await User.findById(req.userId);
    if (!user) {
      const error = new Error("No user found!");
      error.code = 404;
      throw error;
    }

    return {
      ...user._doc,
      _id: user._id.toString()
    }
  },

  // updateStatus resolver to update authenticated user's status
  updateStatus: async function({ status }, req) {
    if (!req.auth) {
      const error = new Error("Not authenticated!");
      error.statusCode = 401;
      throw error;
    }

    const user = await User.findById(req.userId);
    if (!user) {
      const error = new Error("no user found!");
      error.statusCode = 404;
      throw error;
    }

    user.status = status;
    const updateUser = await user.save();

    return {
      ...updateUser._doc,
      _id: updateUser._id.toString()
    };
  }
};
