const jwt = require("jsonwebtoken");

// Middleware to check if the user is authenticated
module.exports = (req, res, next) => {
  const authHeader = req.get("Authorization");

  // Check if the Authorization header is present
  if (!authHeader) {
    req.auth = false;
    next();
  }

  // extract the token from the header
  const token = authHeader.split(" ")[1];

  // Verify the token
  let decodedToken;
  try {
    decodedToken = jwt.verify(token, "somesecretkey");
  } catch (err) {
    req.auth = false;
    next();
  }

  // Check if the token is valid
  if (!decodedToken) {
    req.auth = false;
    next();
  }

  req.userId = decodedToken.userId;
  req.auth = true;
  next();
};
