import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import recipesRouter from './routes/recipes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// API Routes
app.use('/api', recipesRouter);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Recipe Smart API', timestamp: new Date() });
});

app.listen(PORT, () => {
  console.log(`🚀 Recipe Smart Backend API running at http://localhost:${PORT}`);
});
