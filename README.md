# Aria — Variance Commentary Agent

A Next.js application that generates draft variance commentary for financial variance analysis using AWS Bedrock (Claude Sonnet 4).

## Overview

Upload current and prior period trial balances → Get draft variance commentary for every material line item in ~90 seconds → Review, edit, approve, and export.

## Features

- **Automated File Parsing**: Supports CSV and Excel files with automatic column detection
- **Smart Variance Analysis**: Configurable materiality thresholds (dollar amount + percentage)
- **AI-Powered Commentary**: Uses AWS Bedrock (Claude Sonnet 4) to generate contextual variance explanations
- **Quality Scoring**: 4-point quality gate with numerical accuracy, directional correctness, completeness, and causal plausibility checks
- **Interactive Review**: Sortable/filterable table with expand/collapse, inline editing, and bulk approval
- **Excel Export**: One-click export to formatted Excel workbook
- **Audit Trail**: Complete history of all actions (generation, edits, approvals)

## Tech Stack

- **Framework**: Next.js 16 (App Router) + TypeScript
- **Styling**: Tailwind CSS + shadcn/ui
- **Database**: SQLite via Drizzle ORM
- **LLM**: AWS Bedrock Converse API (Claude Sonnet 4)
- **File Processing**: SheetJS (xlsx) + PapaParse (csv)

## Getting Started

### Prerequisites

- Node.js 18+
- AWS Bedrock API Key (with access to Claude Sonnet 4 in ap-south-1 region)

### Installation

```bash
npm install
```

### Environment Variables

Create a `.env.local` file:

```env
AWS_BEARER_TOKEN_BEDROCK=your_bedrock_api_key_here
BEDROCK_REGION=ap-south-1
BEDROCK_MODEL_ID=apac.anthropic.claude-sonnet-4-20250514-v1:0
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Production Build

```bash
npm run build
npm start
```

## Usage

1. **Upload Trial Balances**: Navigate to "New Analysis" and upload current + prior period CSV/Excel files
2. **Configure**: Set materiality thresholds and provide business context notes
3. **Generate**: Click "Generate Commentary" - Aria will analyze and draft commentary for all material variances
4. **Review & Approve**: Review quality scores, approve high-confidence items, edit or flag others for manual review
5. **Export**: Download formatted Excel workbook with all commentary

## Sample Data

Test files are included in `sample-data/`:
- `current_period.csv` - March 2026 trial balance (30 accounts)
- `prior_period.csv` - February 2026 trial balance (30 accounts)

Upload these to see Aria generate commentary for 18 material variances.

## Project Structure

```
src/
├── app/                    # Next.js app router pages & API routes
│   ├── page.tsx           # Dashboard (analysis history)
│   ├── new/page.tsx       # Upload & Configure
│   ├── analysis/[id]/     # Review & Approve page
│   └── api/               # REST API routes
├── lib/
│   ├── db/                # Drizzle schema & SQLite connection
│   ├── services/          # Core business logic
│   │   ├── bedrock.ts            # Bedrock API wrapper
│   │   ├── file-parser.ts        # CSV/Excel parsing
│   │   ├── variance-engine.ts    # Variance calculation
│   │   ├── commentary-generator.ts # LLM commentary generation
│   │   └── quality-gate.ts       # Quality scoring
│   ├── prompts.ts         # LLM prompt templates
│   └── types.ts           # TypeScript type definitions
└── components/            # React components + shadcn/ui
```

## API Routes

- `POST /api/upload` - Upload & parse trial balance files
- `GET /api/analyses` - List all analyses
- `GET /api/analyses/[id]` - Get single analysis with line items
- `POST /api/analyses/[id]/generate` - Generate commentary for all material items
- `PATCH /api/line-items/[id]` - Update line item (approve/edit/flag)
- `POST /api/line-items/[id]/regenerate` - Regenerate commentary with additional context
- `GET /api/analyses/[id]/export` - Export to Excel

## Quality Gate

Each generated commentary receives a composite quality score (0-100%) based on:

- **Numerical Accuracy (40%)**: All numbers in text match source data
- **Directional Correctness (20%)**: "Increased" aligns with positive variance
- **Completeness (15%)**: References account name and variance amount
- **Causal Plausibility (25%)**: LLM-scored reasonableness of explanation

Items below 80% are auto-flagged for manual review.

## License

MIT

## Built For

Lyzr AI - Variance Commentary Agent MVP
