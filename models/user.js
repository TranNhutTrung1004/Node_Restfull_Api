const mongoose = require("mongoose");

const schema = mongoose.Schema;

// define user schema
const userSchema = new schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
    },
    password: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      default: "I am new!",
      required: true,
    },
    posts: [
      {
        type: mongoose.Types.ObjectId,
        ref: "Post",
      },
    ],
  },
  { timestamps: true } // automatically create createdAt and updatedAt fields
);

// export user model
module.exports = mongoose.model("User", userSchema);
