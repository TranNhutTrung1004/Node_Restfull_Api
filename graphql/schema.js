const { buildSchema } = require("graphql");

// Define GraphQL schema
module.exports = buildSchema(`

    # define Post type
    type Post {
        _id: ID!
        title: String!
        content: String!
        imageUrl: String!
        creator: User!
        createdAt: String!
        updatedAt: String!
    }

    # define User type
    type User {
        _id: ID!
        email: String!
        name: String!
        password: String!
        status: String!
        posts: [Post!]!
    }

    type PostData {
        posts: [Post!]!
        totalPosts: Int!
        page: Int!
        maxPage: Int!
    }

    type authData {
        token: String!
        userId: String!
    }

    # define arguments for mutations by keyword 'input'
    input userInputData {
        email: String!
        name: String!
        password: String!
    }

    type RootQuery {
        login(email: String!, password: String!): authData!
        posts(page: Int!): PostData!
        post(_id: ID!): Post!
        user: User!
    }

    # define root mutation type
    type RootMutation {
        createUser(userInput: userInputData): User!
        createPost(title: String!, content: String!, imageUrl: String!): Post!
        updatePost(_id: ID!, title: String!, content: String!, imageUrl: String!): Post!
        deletePost(_id: ID!): Boolean!
        updateStatus(status: String!): User!
    }

    # define main schema with mutation entry points
    schema {
        query: RootQuery
        mutation: RootMutation
    }

`)