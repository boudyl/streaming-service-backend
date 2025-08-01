const mongoose = require('mongoose');

const movieSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  releaseYear: {
    type: Number,
    required: true
  },
  genre: {
    type: [String], // Array of strings (e.g., ["Action", "Sci-Fi"])
    default: []
  },
  duration: { // in minutes
    type: Number,
    default: 0
  },
  director: {
    type: String,
    trim: true
  },
  cast: {
    type: [String], // Array of strings
    default: []
  },
  thumbnailUrl: {
    type: String,
    trim: true // URL to an image thumbnail
  },
  videoUrl: {
    type: String,
    trim: true, // URL to the actual video file (e.g., HLS stream)
    required: true
  },
  // You can add more fields like 'rating', 'likes', 'views', 'uploadDate' etc.
}, {
  timestamps: true // Adds createdAt and updatedAt timestamps automatically
});

const Movie = mongoose.model('Movie', movieSchema);

module.exports = Movie;