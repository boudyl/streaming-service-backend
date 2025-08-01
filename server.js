const express = require('express');
const cors = require('cors'); // Keep this require, even if middleware is commented out
const mongoose = require('mongoose');
const Movie = require('./models/Movie');
const User = require('./models/User'); // Ensure User model is imported
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv'); // Import dotenv

// Load environment variables from .env file
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION! Shutting down...');
  console.error(err.name, err.message, err.stack);
  process.exit(1); // Exit with a failure code
});

process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED REJECTION! Shutting down...');
  console.error(err.name, err.message, err.stack);
  process.exit(1); // Exit with a failure code
});
dotenv.config();

// Your provided JWT Secret - IMPORTANT: Make sure this matches the one in your .env
const JWT_SECRET = process.env.JWT_SECRET;
const MONGODB_URI = process.env.MONGODB_URI; // Get MongoDB URI from .env

if (!JWT_SECRET) {
  console.error('FATAL ERROR: JWT_SECRET is not defined in .env file.');
  process.exit(1);
}
if (!MONGODB_URI) {
  console.error('FATAL ERROR: MONGODB_URI is not defined in .env.');
  process.exit(1);
}

const app = express();
const port = 3000;

// GLOBAL REQUEST LOGGER: This should now appear for every incoming request.
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] Incoming Request: ${req.method} ${req.originalUrl}`);
  next(); // IMPORTANT: This calls the next middleware in the chain
});


// Import the authentication middleware
const auth = require('./middleware/auth');
// Import the authorization middleware
const authorize = require('./middleware/authorize'); // Make sure this path is correct

// Middleware to enable CORS for your frontend - TEMPORARILY COMMENTED OUT FOR DEBUGGING
// app.use(cors({
//   origin: 'http://localhost:5173'
// }));

// Middleware to parse JSON request bodies - THIS IS UNCOMMENTED
app.use(express.json());


// --- MONGODB CONNECTION CODE ---
mongoose.connect(MONGODB_URI)
.then(() => console.log('Connected to MongoDB'))
.catch(err => console.error('Could not connect to MongoDB:', err));
// --- END MONGODB CONNECTION CODE ---


// Define your API routes (all routes must come AFTER `const app = express();` and general middleware)

// Root route
app.get('/', (req, res) => {
  res.json({ message: "Streaming Service API is running!", status: "OK" });
});

// Public Route: Get All Movies
app.get('/api/movies', async (req, res) => {
  try {
    const movies = await Movie.find();
    res.json(movies);
  } catch (err) {
    console.error('Error fetching movies:', err);
    res.status(500).json({ message: 'Server error fetching movies', error: err.message });
  }
});

// Public Route: Get a Single Movie by ID
app.get('/api/movies/:id', async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    res.json(movie);
  } catch (err) {
    console.error('Error fetching single movie:', err);
    if (err.kind === 'ObjectId') {
      return res.status(400).json({ message: 'Invalid movie ID format' });
    }
    res.status(500).json({ message: 'Server error fetching movie', error: err.message });
  }
});


// --- PROTECTED ROUTES (require authentication with 'auth' middleware) ---

// Protected Route: Add a New Movie - Adding authorize('admin') here
app.post('/api/movies', auth, authorize('admin'), async (req, res) => { // Added authorize('admin')
  try {
    const newMovie = await Movie.create(req.body);
    res.status(201).json(newMovie);
  } catch (err) {
    console.error('Error adding movie:', err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: 'Server error adding movie', error: err.message });
  }
});

// Protected Route: Update a Movie by ID - Adding authorize('admin') here
app.put('/api/movies/:id', auth, authorize('admin'), async (req, res) => { // Added authorize('admin')
  try {
    const updatedMovie = await Movie.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!updatedMovie) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    res.json(updatedMovie);
  } catch (err) {
    console.error('Error updating movie:', err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    if (err.kind === 'ObjectId') {
      return res.status(400).json({ message: 'Invalid movie ID format' });
    }
    res.status(500).json({ message: 'Server error updating movie', error: err.message });
  }
});

// Protected Route: Delete a Movie by ID - Adding authorize('admin') here
app.delete('/api/movies/:id', auth, authorize('admin'), async (req, res) => { // Added authorize('admin')
  try {
    const deletedMovie = await Movie.findByIdAndDelete(req.params.id);
    if (!deletedMovie) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    res.json({ message: 'Movie deleted successfully', deletedMovieId: deletedMovie._id });
  } catch (err) {
      console.error('Error deleting movie:', err);
      if (err.kind === 'ObjectId') {
        return res.status(400).json({ message: 'Invalid movie ID format' });
      }
    res.status(500).json({ message: 'Server error deleting movie', error: err.message });
  }
});

// --- User Favorite Movie Routes (Protected) ---
// These are correctly placed after 'app' is defined.

// Route to Add a Movie to Favorites
app.post('/api/users/favorites/:movieId', auth, async (req, res) => {
  try {
    const movieId = req.params.movieId;

    const movie = await Movie.findById(movieId);
    if (!movie) {
      return res.status(404).json({ message: 'Movie not found' });
    }

    const user = await User.findById(req.user.id);

    if (user.favoriteMovies.includes(movieId)) {
      return res.status(400).json({ message: 'Movie already in favorites' });
    }

    user.favoriteMovies.push(movieId);
    await user.save();

    res.json({ message: 'Movie added to favorites', userFavorites: user.favoriteMovies });

  } catch (err) {
    console.error('Error adding movie to favorites:', err);
    if (err.kind === 'ObjectId') {
      return res.status(400).json({ message: 'Invalid movie ID format' });
    }
    res.status(500).json({ message: 'Server error adding favorite movie', error: err.message });
  }
});

// Route to Remove a Movie from Favorites
app.delete('/api/users/favorites/:movieId', auth, async (req, res) => {
  try {
    const movieId = req.params.movieId;

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const initialLength = user.favoriteMovies.length;
    user.favoriteMovies = user.favoriteMovies.filter(
      (favMovieId) => favMovieId.toString() !== movieId
    );

    if (user.favoriteMovies.length === initialLength) {
      return res.status(404).json({ message: 'Movie not found in favorites' });
    }

    await user.save();

    res.json({ message: 'Movie removed from favorites', userFavorites: user.favoriteMovies });

  } catch (err) {
    console.error('Error removing movie from favorites:', err);
    if (err.kind === 'ObjectId') {
      return res.status(400).json({ message: 'Invalid movie ID format' });
    }
    res.status(500).json({ message: 'Server error removing favorite movie', error: err.message });
  }
});

// Route to Get All Favorite Movies for the Authenticated User
app.get('/api/users/favorites', auth, async (req, res) => {
  try {
    // Populate the 'favoriteMovies' field to get full movie details
    const user = await User.findById(req.user.id).populate('favoriteMovies');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user.favoriteMovies);

  } catch (err) {
    console.error('Error fetching favorite movies:', err);
    res.status(500).json({ message: 'Server error fetching favorite movies', error: err.message });
  }
});


// --- User Authentication Routes (Public) ---
app.post('/api/register', async (req, res) => {
  try {
    // Corrected: Destructure all fields including new ones
    const { username, email, password, firstName, lastName, favoriteGenres } = req.body;

    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ message: 'User with that email already exists.' });
    }

    user = await User.findOne({ username });
    if (user) {
      return res.status(400).json({ message: 'Username is already taken.' });
    }

    // Corrected: Pass all extracted fields to the User constructor
    user = new User({ username, email, password, firstName, lastName, favoriteGenres });
    await user.save();

    // You might want to include the new fields in the success response too
    res.status(201).json({
      message: 'User registered successfully!',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        firstName: user.firstName, // Include new fields
        lastName: user.lastName,   // Include new fields
        favoriteGenres: user.favoriteGenres // Include new fields
      }
    });

  } catch (err) {
    console.error('Error during user registration:', err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: 'Server error during registration.', error: err.message });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // --- IMPORTANT FIX HERE: Explicitly select password ---
    const user = await User.findOne({ email }).select('+password');
    // --- END IMPORTANT FIX ---

    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const payload = {
      user: {
        id: user.id
      }
    };

    jwt.sign(
      payload,
      JWT_SECRET,
      { expiresIn: '1h' },
      (err, token) => {
        if (err) throw err;
        res.json({ message: 'Logged in successfully!', token });
      }
    );

  } catch (err) {
    console.error('Error during user login:', err);
    res.status(500).json({ message: 'Server error during login.', error: err.message });
  }
});

// --- Protected User Profile Route (Get Current User) ---
app.get('/api/auth', auth, async (req, res) => {
  console.log('--- Inside GET /api/auth route handler ---');
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      console.log('GET /api/auth: User not found for ID', req.user.id);
      return res.status(404).json({ message: 'User not found' });
    }
    console.log('GET /api/auth: User found, sending response.');
    res.json(user);
  } catch (err) {
    console.error('Error in GET /api/auth route:', err);
    res.status(500).send('Server Error');
  }
});


// Start the server
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
  console.log(`Visit http://localhost:${port} to test`);
});