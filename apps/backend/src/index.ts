import './utils/load-env.js';
import app from './app.js';
import connectDB from './db/index.js';

const PORT = process.env.PORT || 5000;

const startServer = async (): Promise<void> => {
  try {
    await connectDB();
  } catch (error) {
    console.error(
      '❌ Server startup aborted because MongoDB connection failed:',
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
};

startServer();
