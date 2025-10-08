# BXF Manager

A web application for managing BXF (Broadcast Exchange Format) files with cloud storage support.

## Features

- 📁 **Drag & Drop** - Drag and drop BXF files directly into the application
- 📝 **Monaco Editor** - VS Code-like editor with syntax highlighting
- 🎨 **Automatic formatting** - Automatically formats XML on load and save
- ☁️ **Cloud storage** - Save and load files from S3-compatible cloud storage (MinIO)
- 💾 **Local download** - Save files locally to your computer
- 🔍 **Minimap** - Easy navigation in large files
- 📊 **File list** - View all your files in the cloud

## Installation

```bash
npm install
```

## Configuration

### 1. Create MinIO instance in OSC

To enable cloud storage, you need a MinIO instance. Create one through OSC:

```bash
# Through OSC MCP tool or via OSC web interface
# Create a MinIO instance and note:
# - Endpoint URL
# - Access Key
# - Secret Key
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your MinIO credentials:

```bash
cp .env.example .env
```

Edit `.env`:

```env
# MinIO / S3 Configuration
S3_ENDPOINT=https://your-minio-instance.osc.eyevinn.technology
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=your-access-key
S3_SECRET_ACCESS_KEY=your-secret-key
S3_BUCKET_NAME=bxf-files

# Server Configuration
PORT=3001
```

**Note:** The application works without cloud storage - it will only use local file handling.

## Usage

### Development

Start backend server:
```bash
npm run server:dev
```

Start frontend (in another terminal window):
```bash
npm run dev
```

Open http://localhost:3000 in your web browser.

### Production

```bash
npm run build
npm run server
```

## Features in Detail

### Editor
- **Syntax highlighting** for XML/BXF
- **Minimap** for overview of large files
- **Line numbers**
- **Code folding** for XML structures
- **Search & Replace** (Ctrl/Cmd + F)
- **Automatic indentation**

### Cloud Storage
When cloud storage is configured:
- ☁️ **Save to cloud** - Formats and uploads the file
- 📥 **Load from cloud** - List and download files
- 🗑️ **Delete from cloud** - Delete files from cloud storage

### Keyboard Shortcuts
- `Ctrl/Cmd + S` - Save file
- `Ctrl/Cmd + F` - Search in file
- `Ctrl/Cmd + Shift + F` - Format document

## Technology

- **Frontend**: React + TypeScript + Vite
- **Editor**: Monaco Editor (VS Code)
- **Backend**: Node.js + Express
- **Storage**: MinIO (S3-compatible)
- **XML Parsing**: fast-xml-parser
- **File handling**: Multer

## API Endpoints

### Cloud Storage
- `GET /api/cloud/status` - Check if cloud storage is enabled
- `GET /api/cloud/files` - List all files
- `GET /api/cloud/files/:filename` - Get a specific file
- `POST /api/cloud/files` - Upload a file
- `DELETE /api/cloud/files/:filename` - Delete a file

### BXF Processing
- `POST /api/bxf/parse` - Parse BXF file
- `POST /api/bxf/export` - Export BXF
- `POST /api/bxf/validate` - Validate BXF structure

## BXF Format

BXF (Broadcast Exchange Format) is an XML-based standard for exchanging program and scheduling information between broadcast systems.

## Security

- Environment variables are used for sensitive credentials
- CORS protection on backend
- File size limits (10MB)

## License

MIT
