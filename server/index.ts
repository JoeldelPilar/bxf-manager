import express from 'express'
import cors from 'cors'
import multer from 'multer'
import { XMLParser, XMLBuilder } from 'fast-xml-parser'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import { createStorage } from './storage.js'

dotenv.config()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const port = process.env.PORT || 3001

// Initialize cloud storage (async)
let storage: Awaited<ReturnType<typeof createStorage>> = null

// Middleware
const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(origin => origin.trim())
    : 'http://localhost:3000',
  credentials: true,
  optionsSuccessStatus: 200
}
app.use(cors(corsOptions))
app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ limit: '50mb', extended: true }))

// Multer setup för filuppladdning
const upload = multer({
  dest: 'uploads/',
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
})

// XML Parser konfiguration
const parserOptions = {
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseAttributeValue: true,
  trimValues: true,
  processEntities: false, // Prevent XXE attacks
  allowBooleanAttributes: true
}

const parser = new XMLParser(parserOptions)
const builder = new XMLBuilder({
  ...parserOptions,
  format: true,
  indentBy: '  ',
  suppressEmptyNode: true
})

// Skapa uploads directory om den inte finns
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads')
}

// Security: Sanitize filename to prevent path traversal
function sanitizeFilename(filename: string): string {
  // Remove any path separators and parent directory references
  const basename = path.basename(filename)
  // Remove any non-alphanumeric characters except dots, hyphens, and underscores
  const sanitized = basename.replace(/[^a-zA-Z0-9.\-_]/g, '_')
  // Ensure the filename ends with .xml or .bxf
  if (!sanitized.endsWith('.xml') && !sanitized.endsWith('.bxf')) {
    return sanitized + '.bxf'
  }
  return sanitized
}

// Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'BXF Manager API is running' })
})

// Parse BXF fil
app.post('/api/bxf/parse', upload.single('bxfFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' })
    }

    const filePath = req.file.path
    const xmlContent = fs.readFileSync(filePath, 'utf-8')

    // Parse XML
    const parsedData = parser.parse(xmlContent)

    // Rensa upp temporär fil
    fs.unlinkSync(filePath)

    res.json({
      success: true,
      parsed: parsedData,
      raw: xmlContent
    })
  } catch (error) {
    console.error('Error parsing BXF file:', error)
    res.status(500).json({
      error: 'Failed to parse BXF file'
    })
  }
})

// Konvertera JSON tillbaka till BXF XML
app.post('/api/bxf/export', (req, res) => {
  try {
    const { data } = req.body

    if (!data) {
      return res.status(400).json({ error: 'No data provided' })
    }

    const xmlContent = builder.build(data)

    res.setHeader('Content-Type', 'application/xml')
    res.setHeader('Content-Disposition', 'attachment; filename=exported.bxf')
    res.send(xmlContent)
  } catch (error) {
    console.error('Error exporting BXF:', error)
    res.status(500).json({
      error: 'Failed to export BXF'
    })
  }
})

// Validera BXF struktur
app.post('/api/bxf/validate', (req, res) => {
  try {
    const { data } = req.body

    if (!data) {
      return res.status(400).json({ error: 'No data provided' })
    }

    // Grundläggande BXF validering
    const errors: string[] = []
    const warnings: string[] = []

    // Kontrollera om det finns BXF root element
    if (!data.BXF && !data.Bxf && !data.bxf) {
      errors.push('Missing BXF root element')
    }

    // Här kan du lägga till mer specifik BXF validering

    res.json({
      valid: errors.length === 0,
      errors,
      warnings
    })
  } catch (error) {
    console.error('Error validating BXF:', error)
    res.status(500).json({
      error: 'Failed to validate BXF'
    })
  }
})

// Cloud storage endpoints
app.get('/api/cloud/files', async (req, res) => {
  try {
    if (!storage) {
      return res.status(503).json({ error: 'Cloud storage not configured' })
    }

    const files = await storage.listFiles()
    res.json({ files })
  } catch (error) {
    console.error('Error listing files:', error)
    res.status(500).json({
      error: 'Failed to list files'
    })
  }
})

app.get('/api/cloud/files/:filename', async (req, res) => {
  try {
    if (!storage) {
      return res.status(503).json({ error: 'Cloud storage not configured' })
    }

    const { filename } = req.params
    const sanitizedFilename = sanitizeFilename(filename)
    const content = await storage.getFile(sanitizedFilename)

    res.json({
      filename,
      content
    })
  } catch (error) {
    console.error('Error getting file:', error)
    res.status(500).json({
      error: 'Failed to get file'
    })
  }
})

app.post('/api/cloud/files', async (req, res) => {
  try {
    if (!storage) {
      return res.status(503).json({ error: 'Cloud storage not configured' })
    }

    const { filename, content } = req.body

    if (!filename || !content) {
      return res.status(400).json({ error: 'Filename and content required' })
    }

    const sanitizedFilename = sanitizeFilename(filename)
    await storage.uploadFile(sanitizedFilename, content)

    res.json({
      success: true,
      message: 'File saved to cloud',
      filename: sanitizedFilename
    })
  } catch (error) {
    console.error('Error saving file:', error)
    res.status(500).json({
      error: 'Failed to save file'
    })
  }
})

app.delete('/api/cloud/files/:filename', async (req, res) => {
  try {
    if (!storage) {
      return res.status(503).json({ error: 'Cloud storage not configured' })
    }

    const { filename } = req.params
    const sanitizedFilename = sanitizeFilename(filename)
    await storage.deleteFile(sanitizedFilename)

    res.json({
      success: true,
      message: 'File deleted from cloud'
    })
  } catch (error) {
    console.error('Error deleting file:', error)
    res.status(500).json({
      error: 'Failed to delete file'
    })
  }
})

app.get('/api/cloud/status', (req, res) => {
  res.json({
    enabled: storage !== null,
    message: storage ? 'Cloud storage is configured' : 'Cloud storage is not configured'
  })
})

// Initialize storage and start server
async function startServer() {
  storage = await createStorage()

  app.listen(port, () => {
    console.log(`BXF Manager API server running on http://localhost:${port}`)
    if (storage) {
      console.log('✓ Cloud storage enabled')
    } else {
      console.log('✗ Cloud storage disabled (configure .env to enable)')
    }
  })
}

startServer().catch(error => {
  console.error('Failed to start server:', error)
  process.exit(1)
})
