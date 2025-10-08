import { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command, DeleteObjectCommand, CreateBucketCommand, HeadBucketCommand } from '@aws-sdk/client-s3'
import { Readable } from 'stream'

interface StorageConfig {
  endpoint: string
  region: string
  credentials: {
    accessKeyId: string
    secretAccessKey: string
  }
  bucket: string
}

export class CloudStorage {
  private s3Client: S3Client
  private bucket: string

  constructor(config: StorageConfig) {
    this.s3Client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      credentials: config.credentials,
      forcePathStyle: true, // Viktigt för MinIO
    })
    this.bucket = config.bucket
  }

  async ensureBucketExists(): Promise<void> {
    try {
      await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }))
    } catch (error: any) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        console.log(`Bucket ${this.bucket} does not exist, creating...`)
        try {
          await this.s3Client.send(new CreateBucketCommand({ Bucket: this.bucket }))
          console.log(`✓ Bucket ${this.bucket} created successfully`)
        } catch (createError) {
          console.error('Failed to create bucket:', createError)
          throw createError
        }
      } else {
        throw error
      }
    }
  }

  async uploadFile(key: string, content: string | Buffer): Promise<void> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: content,
      ContentType: 'application/xml',
    })

    await this.s3Client.send(command)
  }

  async getFile(key: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    })

    const response = await this.s3Client.send(command)

    if (!response.Body) {
      throw new Error('No file content')
    }

    const stream = response.Body as Readable
    const chunks: Buffer[] = []

    return new Promise((resolve, reject) => {
      stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
      stream.on('error', reject)
      stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')))
    })
  }

  async listFiles(prefix: string = ''): Promise<Array<{ key: string; size: number; lastModified: Date }>> {
    const command = new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: prefix,
    })

    const response = await this.s3Client.send(command)

    if (!response.Contents) {
      return []
    }

    return response.Contents.map(item => ({
      key: item.Key || '',
      size: item.Size || 0,
      lastModified: item.LastModified || new Date(),
    }))
  }

  async deleteFile(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    })

    await this.s3Client.send(command)
  }
}

// Skapa storage instance
export async function createStorage(): Promise<CloudStorage | null> {
  const endpoint = process.env.S3_ENDPOINT
  const region = process.env.S3_REGION || 'us-east-1'
  const accessKeyId = process.env.S3_ACCESS_KEY_ID
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY
  const bucket = process.env.S3_BUCKET_NAME || 'bxf-files'

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    console.warn('S3 credentials not configured. Cloud storage will be disabled.')
    return null
  }

  const storage = new CloudStorage({
    endpoint,
    region,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    bucket,
  })

  try {
    await storage.ensureBucketExists()
  } catch (error) {
    console.error('Failed to initialize storage:', error)
    return null
  }

  return storage
}
