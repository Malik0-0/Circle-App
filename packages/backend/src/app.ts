import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import authRoutes from './routes/auth';
import threadRoutes from './routes/threads';
import profileRoutes from './routes/profile';
import suggestionsRoutes from './routes/suggestions';
import followsRoutes from './routes/follows';
import searchRoutes from './routes/search';

export const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(morgan('dev'));

app.use('/api/auth', authRoutes);
app.use('/api/threads', threadRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/suggestions', suggestionsRoutes);
app.use('/api/follows', followsRoutes);
app.use('/api/search', searchRoutes);

app.get('/', (_, res) => res.json({ ok: true, service: 'circle-backend' }));

app.use((err: any, _req: any, res: any, _next: any) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Error' });
});