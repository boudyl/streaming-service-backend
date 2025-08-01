// middleware/auth.js
const jwt = require('jsonwebtoken');
const User = require('../models/User'); // Assuming your User model is in ../models/User.js

// IMPORTANT: Ensure this JWT_SECRET matches the one in your server.js and .env
const JWT_SECRET = process.env.JWT_SECRET;

// Ensure JWT_SECRET is loaded
if (!JWT_SECRET) {
    console.error('FATAL ERROR: JWT_SECRET is not defined in auth.js. Make sure .env is loaded.');
    // Do not exit here, let server.js handle it, but log loudly.
}

const auth = async (req, res, next) => {
  console.log('--- Auth Middleware Initiated ---'); // THIS LOG IS CRITICAL
  const token = req.header('x-auth-token');

  // Check if token exists
  if (!token) {
    console.log('Auth Blocked: No token, authorization denied');
    return res.status(401).json({ message: 'No token, authorization denied' });
  }

  try {
    console.log(`Token from header: ${token}`);
    console.log(`JWT_SECRET type: ${typeof JWT_SECRET}`);
    console.log(`JWT_SECRET length: ${JWT_SECRET ? JWT_SECRET.length : 'N/A'}`);


    // Verify token
    const decoded = jwt.verify(token, JWT_SECRET);
    console.log('Token verified successfully.');

    // Attach user from token payload to request object
    // The payload has { user: { id: '...' } }
    req.user = decoded.user;
    console.log(`User ID from token: ${req.user.id}`);

    // Fetch user from DB to get their current role and full details
    const userInDB = await User.findById(req.user.id).select('-password'); // Exclude password
    if (!userInDB) {
        console.log('Auth Blocked: User not found in DB after token verification.');
        return res.status(401).json({ message: 'Token is valid, but user not found.' });
    }

    // Add the role to req.user for authorization middleware
    req.user.role = userInDB.role;
    console.log(`User found: ${JSON.stringify(userInDB.toObject())}`); // Log full user object for debug
    console.log('--- Auth Middleware Debug End ---');

    next(); // Proceed to the next middleware or route handler

  } catch (err) {
    // Check for specific JWT errors for clearer messages
    if (err.name === 'TokenExpiredError') {
      console.log('Auth Blocked: Token expired');
      return res.status(401).json({ message: 'Token expired' });
    }
    if (err.name === 'JsonWebTokenError') {
      console.log('Auth Blocked: Invalid token');
      return res.status(401).json({ message: 'Token is not valid' });
    }
    console.error('Auth Middleware Error:', err.message); // Log the actual error message
    res.status(500).json({ message: 'Server error during authentication', error: err.message });
  }
};

module.exports = auth;