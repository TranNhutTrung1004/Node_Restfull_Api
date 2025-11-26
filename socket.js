let io;

module.exports = {
    // initialize socket.io with the HTTP server
    init: (httpServer) => {
        io = require("socket.io")(httpServer);
        return io;
    },

    // get the initialized socket.io instance
    getIO: () => {
        if (!io) {
            throw new Error("Socket.io not initialized!");
        }
        return io;
    }
}