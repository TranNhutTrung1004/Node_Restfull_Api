const mongoose = require('mongoose');
const schema = mongoose.Schema;

// define post schema
const postSchema = new schema({
    title: {
        type: String,
        required: true
    },
    content: {
        type: String,
        required: true
    },
    imageUrl: { 
        type: String,
        required: true
    },
    creator: { 
        type: schema.Types.ObjectId,
        required: true
    }
}, { timestamps: true }); // automatically create createdAt and updatedAt fields

// export post model
module.exports = mongoose.model('Post', postSchema);