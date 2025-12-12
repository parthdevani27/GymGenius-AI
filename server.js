import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import os from 'os';

const app = express();
const PORT = 3001;

// Allow all origins to prevent CORS issues when accessing from different devices
app.use(cors({ origin: '*' }));

// Increase payload limit for base64 images
app.use(express.json({ limit: '50mb' }));

// Logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

const MONGO_URI = "mongodb+srv://parthdevani2121_db_user:yoVqrYPIg1VpIaNt@cluster0.tkqsfpf.mongodb.net/?appName=Cluster0";

mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ Connected to MongoDB successfully'))
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    // Continue running express even if DB fails, so we can see logs
  });

// Schema for storing the entire application state per user
const UserDataSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  data: { type: Object, required: true }, // Stores the AppState
  updatedAt: { type: Date, default: Date.now }
});

const UserData = mongoose.model('UserData', UserDataSchema);

// Root route for testing connection
app.get('/', (req, res) => {
  res.send('GymGenius Backend is Running!');
});

// Route to get data
app.get('/api/sync', async (req, res) => {
  try {
    const doc = await UserData.findOne({ userId: 'default-user' });
    if (doc) {
        console.log("Found data for user, returning.");
        res.json({ data: doc.data });
    } else {
        console.log("No data found for user.");
        res.json({ data: null });
    }
  } catch (error) {
    console.error('Error fetching data:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Route to save data
app.post('/api/sync', async (req, res) => {
  try {
    const { data } = req.body;
    if (!data) return res.status(400).json({ error: "No data provided" });

    await UserData.findOneAndUpdate(
      { userId: 'default-user' },
      { data, updatedAt: new Date() },
      { upsert: true, new: true }
    );
    console.log("Data saved successfully.");
    res.json({ success: true });
  } catch (error) {
    console.error('Error saving data:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Get local IP for convenience
const getLocalIp = () => {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]!) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 GymGenius Backend running!`);
  console.log(`👉 Local:   http://localhost:${PORT}`);
  console.log(`👉 Network: http://${getLocalIp()}:${PORT}\n`);
});