// middleware/authorize.js
const authorize = (requiredRole) => {
  return (req, res, next) => {
    // req.user should be populated by the 'auth' middleware
    if (!req.user) {
      console.log('Authorization Blocked: req.user is not defined. (Auth middleware might have failed or not run)');
      return res.status(401).json({ message: 'Authentication required. No user found in request.' });
    }

    console.log('--- Authorize Middleware Debug ---');
    console.log('req.user:', req.user); // Log the entire req.user object
    console.log('req.user.role:', req.user.role);
    console.log('Required Role:', requiredRole);

    if (req.user.role !== requiredRole) {
      console.log(`Authorization Blocked: User role "${req.user.role}" does not match required role "${requiredRole}"`);
      return res.status(403).json({ message: 'Access denied: Insufficient role.' });
    }

    console.log(`Authorization Granted: User role "${req.user.role}" matches required role "${requiredRole}"`);
    next(); // User has the required role, proceed to the next middleware/route handler
  };
};

module.exports = authorize;