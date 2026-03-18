# Deployment Guide

## Deploy to Vercel (Recommended)

### Prerequisites
- Vercel account (free tier works)
- AWS Bedrock API key

### Option 1: Deploy via Vercel Dashboard (Easiest)

1. **Push to GitHub** (if not already done):
   ```bash
   # Create a new GitHub repo, then:
   git remote add origin https://github.com/YOUR_USERNAME/variance-commentary-agent.git
   git push -u origin main
   ```

2. **Import to Vercel**:
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your GitHub repository
   - Vercel will auto-detect Next.js settings

3. **Add Environment Variables**:
   - In the deployment settings, add these environment variables:
     ```
     AWS_BEARER_TOKEN_BEDROCK=<your_bedrock_api_key>
     BEDROCK_REGION=ap-south-1
     BEDROCK_MODEL_ID=apac.anthropic.claude-sonnet-4-20250514-v1:0
     ```

4. **Deploy**:
   - Click "Deploy"
   - Your app will be live at `https://your-project.vercel.app` in ~2 minutes

### Option 2: Deploy via Vercel CLI

1. **Install Vercel CLI**:
   ```bash
   npm i -g vercel
   ```

2. **Login**:
   ```bash
   vercel login
   ```

3. **Add Environment Variables**:
   ```bash
   vercel env add AWS_BEARER_TOKEN_BEDROCK
   # Paste your Bedrock API key when prompted
   # Select: Production, Preview, Development (all 3)
   ```

4. **Deploy**:
   ```bash
   vercel --prod
   ```

5. **Your app is live!** The CLI will output the production URL.

### Post-Deployment

- **Custom Domain**: Add via Vercel dashboard → Project Settings → Domains
- **Continuous Deployment**: Push to `main` branch to auto-deploy
- **Monitor**: Check deployment logs in Vercel dashboard

## Alternative: Deploy to Other Platforms

### Railway

```bash
railway login
railway init
railway add # Add AWS_BEARER_TOKEN_BEDROCK, BEDROCK_REGION, BEDROCK_MODEL_ID
railway up
```

### Render

1. Create a new Web Service
2. Connect your GitHub repo
3. Build Command: `npm run build`
4. Start Command: `npm start`
5. Add environment variables in Render dashboard

### Self-Hosted (VPS/Docker)

```bash
# Build for production
npm run build

# Start production server
npm start

# Or use PM2 for process management
npm i -g pm2
pm2 start npm --name "aria" -- start
pm2 save
pm2 startup
```

## Important Notes

- **SQLite in Production**: The app uses SQLite which works fine for MVP/demo but for production at scale, consider PostgreSQL
- **File Storage**: Uploaded files are stored in `/uploads` directory - this is ephemeral on Vercel. For production, use S3 or similar
- **Region Selection**: Bedrock model is in `ap-south-1` (Mumbai) - ensure your deployment region is nearby for low latency
- **Rate Limits**: Bedrock has rate limits - for high volume, implement request queuing

## Environment Variables Required

```env
AWS_BEARER_TOKEN_BEDROCK=<your_api_key>
BEDROCK_REGION=ap-south-1
BEDROCK_MODEL_ID=apac.anthropic.claude-sonnet-4-20250514-v1:0
```
