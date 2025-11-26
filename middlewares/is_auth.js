const jwt = require('jsonwebtoken');

// Middleware to check if the user is authenticated
module.exports = (req, res, next) => {
  const authHeader = req.get('Authorization');

  // Check if the Authorization header is present
  if (!authHeader) {
    const error = new Error('Not authenticated');
    error.statusCode = 401;
    throw error;
  }

  // extract the token from the header
  const token = authHeader.split(' ')[1];

  // Verify the token
  let decodedToken;
  try {
    decodedToken = jwt.verify(token, 'somesecretkey');
  } catch (err) {
    err.statusCode = 500;
    throw err;
  }

  // Check if the token is valid
  if (!decodedToken) {
    const error = new Error('Not authenticated');
    error.statusCode = 401;
    throw error;
  }

  req.userId = decodedToken.userId;
  next();
};
