# BXF Manager

En webbapplikation för att hantera BXF (Broadcast Exchange Format) filer med molnlagring.

## Funktioner

- 📁 **Drag & Drop** - Dra och släpp BXF-filer direkt i applikationen
- 📝 **Monaco Editor** - VS Code-liknande editor med syntax highlighting
- 🎨 **Automatisk formatering** - Formaterar XML automatiskt vid inläsning och spara
- ☁️ **Molnlagring** - Spara och ladda filer från S3-kompatibel molnlagring (MinIO)
- 💾 **Lokal nedladdning** - Spara filer lokalt till din dator
- 🔍 **Minimap** - Enkel navigering i stora filer
- 📊 **Fillista** - Se alla dina filer i molnet

## Installation

```bash
npm install
```

## Konfiguration

### 1. Skapa MinIO instans i OSC

För att aktivera molnlagring behöver du en MinIO-instans. Skapa en genom OSC:

```bash
# Genom OSC MCP-verktyget eller via OSC-webbgränssnittet
# Skapa en MinIO-instans och notera:
# - Endpoint URL
# - Access Key
# - Secret Key
```

### 2. Konfigurera miljövariabler

Kopiera `.env.example` till `.env` och fyll i dina MinIO-uppgifter:

```bash
cp .env.example .env
```

Redigera `.env`:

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

**OBS:** Applikationen fungerar även utan molnlagring - då används endast lokal filhantering.

## Användning

### Utveckling

Starta backend-server:
```bash
npm run server:dev
```

Starta frontend (i annat terminalfönster):
```bash
npm run dev
```

Öppna http://localhost:3000 i din webbläsare.

### Produktion

```bash
npm run build
npm run server
```

## Funktioner i detalj

### Editor
- **Syntax highlighting** för XML/BXF
- **Minimap** för översikt av stora filer
- **Line numbers**
- **Code folding** för XML-strukturer
- **Search & Replace** (Ctrl/Cmd + F)
- **Automatisk indentering**

### Molnlagring
När molnlagring är konfigurerad:
- ☁️ **Spara till molnet** - Formaterar och laddar upp filen
- 📥 **Ladda från molnet** - Lista och ladda ner filer
- 🗑️ **Ta bort från molnet** - Radera filer från molnlagring

### Tangentbordsgenvägar
- `Ctrl/Cmd + S` - Spara fil
- `Ctrl/Cmd + F` - Sök i fil
- `Ctrl/Cmd + Shift + F` - Formatera dokument

## Teknologi

- **Frontend**: React + TypeScript + Vite
- **Editor**: Monaco Editor (VS Code)
- **Backend**: Node.js + Express
- **Storage**: MinIO (S3-kompatibel)
- **XML Parsing**: fast-xml-parser
- **Filhantering**: Multer

## API Endpoints

### Cloud Storage
- `GET /api/cloud/status` - Kontrollera om molnlagring är aktiverad
- `GET /api/cloud/files` - Lista alla filer
- `GET /api/cloud/files/:filename` - Hämta en specifik fil
- `POST /api/cloud/files` - Ladda upp en fil
- `DELETE /api/cloud/files/:filename` - Ta bort en fil

### BXF Processing
- `POST /api/bxf/parse` - Parsa BXF-fil
- `POST /api/bxf/export` - Exportera BXF
- `POST /api/bxf/validate` - Validera BXF-struktur

## BXF Format

BXF (Broadcast Exchange Format) är en XML-baserad standard för att utbyta program- och schemaläggningsinformation mellan broadcast-system.

## Säkerhet

- Miljövariabler används för känsliga credentials
- CORS-skydd på backend
- Filstorleksbegränsningar (10MB)

## Licens

MIT
