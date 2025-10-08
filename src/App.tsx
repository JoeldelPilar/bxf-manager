import { useState, useRef, useEffect } from 'react'
import Editor from '@monaco-editor/react'
import xmlFormat from 'xml-formatter'
import './App.css'

interface BxfFile {
  name: string
  content: string
}

interface CloudFile {
  key: string
  size: number
  lastModified: Date
}

interface CloudStatus {
  enabled: boolean
  message: string
}

function App() {
  const [currentFile, setCurrentFile] = useState<BxfFile | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cloudFiles, setCloudFiles] = useState<CloudFile[]>([])
  const [cloudStatus, setCloudStatus] = useState<CloudStatus | null>(null)
  const [showCloudPanel, setShowCloudPanel] = useState(false)
  const [isRenaming, setIsRenaming] = useState(false)
  const [newFileName, setNewFileName] = useState('')
  const editorRef = useRef<any>(null)

  useEffect(() => {
    checkCloudStatus()
  }, [])

  const checkCloudStatus = async () => {
    try {
      const response = await fetch('/api/cloud/status')
      const data = await response.json()
      setCloudStatus(data)
      if (data.enabled) {
        loadCloudFiles()
      }
    } catch (err) {
      console.error('Failed to check cloud status:', err)
    }
  }

  const loadCloudFiles = async () => {
    try {
      const response = await fetch('/api/cloud/files')
      const data = await response.json()
      setCloudFiles(data.files)
    } catch (err) {
      console.error('Failed to load cloud files:', err)
    }
  }

  const formatXml = async (xml: string): Promise<string> => {
    try {
      const formatted = xmlFormat(xml, {
        indentation: '  ',
        collapseContent: true,
        lineSeparator: '\n'
      })
      return formatted
    } catch (error) {
      console.error('Formatting error:', error)
      // Return original if formatting fails
      return xml
    }
  }

  const handleFileRead = async (file: File) => {
    setLoading(true)
    setError(null)

    try {
      const text = await file.text()
      const formattedXml = await formatXml(text)

      setCurrentFile({
        name: file.name,
        content: formattedXml
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read file')
    } finally {
      setLoading(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    const file = e.dataTransfer.files[0]
    if (file && (file.name.endsWith('.xml') || file.name.endsWith('.bxf'))) {
      handleFileRead(file)
    } else {
      setError('Please drop a .xml or .bxf file')
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFileRead(file)
    }
  }

  const handleEditorDidMount = (editor: any) => {
    editorRef.current = editor
  }

  const handleRename = () => {
    if (!currentFile) return
    setNewFileName(currentFile.name)
    setIsRenaming(true)
  }

  const handleRenameConfirm = () => {
    if (!currentFile || !newFileName.trim()) return

    let finalName = newFileName.trim()
    if (!finalName.endsWith('.xml') && !finalName.endsWith('.bxf')) {
      finalName += '.bxf'
    }

    setCurrentFile({
      ...currentFile,
      name: finalName
    })
    setIsRenaming(false)
    setNewFileName('')
  }

  const handleRenameCancel = () => {
    setIsRenaming(false)
    setNewFileName('')
  }

  const handleSaveLocal = async () => {
    if (!currentFile || !editorRef.current) return

    setLoading(true)
    try {
      const content = editorRef.current.getValue()
      const formattedContent = await formatXml(content)
      editorRef.current.setValue(formattedContent)
      // Check if File System Access API is supported
      if ('showSaveFilePicker' in window) {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: currentFile.name,
          types: [
            {
              description: 'BXF Files',
              accept: {
                'application/xml': ['.bxf', '.xml']
              }
            }
          ]
        })

        const writable = await handle.createWritable()
        await writable.write(formattedContent)
        await writable.close()
      } else {
        // Fallback for browsers that don't support File System Access API
        const blob = new Blob([formattedContent], { type: 'application/xml' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = currentFile.name
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Failed to save file')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSaveToCloud = async () => {
    if (!currentFile || !editorRef.current) return

    setLoading(true)
    setError(null)

    try {
      const content = editorRef.current.getValue()
      const formattedContent = await formatXml(content)
      editorRef.current.setValue(formattedContent)

      const response = await fetch('/api/cloud/files', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filename: currentFile.name,
          content: formattedContent
        })
      })

      if (!response.ok) {
        throw new Error('Failed to save to cloud')
      }

      await loadCloudFiles()
      alert(`✓ Saved ${currentFile.name} to cloud`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save to cloud')
    } finally {
      setLoading(false)
    }
  }

  const handleLoadFromCloud = async (filename: string) => {
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/cloud/files/${encodeURIComponent(filename)}`)
      if (!response.ok) {
        throw new Error('Failed to load from cloud')
      }

      const data = await response.json()
      const formattedXml = await formatXml(data.content)

      setCurrentFile({
        name: data.filename,
        content: formattedXml
      })
      setShowCloudPanel(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load from cloud')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteFromCloud = async (filename: string) => {
    if (!confirm(`Are you sure you want to delete ${filename}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/cloud/files/${encodeURIComponent(filename)}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        throw new Error('Failed to delete from cloud')
      }

      await loadCloudFiles()
      alert(`✓ Deleted ${filename} from cloud`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete from cloud')
    }
  }

  const handleFormat = async () => {
    if (!editorRef.current) return

    setLoading(true)
    try {
      const content = editorRef.current.getValue()
      const formatted = await formatXml(content)
      editorRef.current.setValue(formatted)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to format')
    } finally {
      setLoading(false)
    }
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  return (
    <div className="app-container">
      <div className="sidebar">
        <div className="sidebar-header">
          <h1>BXF Manager</h1>
        </div>

        <div className="sidebar-content">
          {!currentFile ? (
            <div className="welcome">
              <h2>Welcome</h2>
              <p>Drag and drop a BXF file here, or click to select a file</p>
              <label className="file-input-label">
                <input
                  type="file"
                  accept=".xml,.bxf"
                  onChange={handleFileInput}
                  style={{ display: 'none' }}
                />
                Select File
              </label>
            </div>
          ) : (
            <div className="file-info">
              <h3>Active File</h3>
              <div className="file-item">
                <span className="file-icon">📄</span>
                {isRenaming ? (
                  <div className="rename-input-container">
                    <input
                      type="text"
                      className="rename-input"
                      value={newFileName}
                      onChange={(e) => setNewFileName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRenameConfirm()
                        if (e.key === 'Escape') handleRenameCancel()
                      }}
                      autoFocus
                    />
                    <div className="rename-buttons">
                      <button onClick={handleRenameConfirm} className="icon-btn-small" title="Confirm">
                        ✓
                      </button>
                      <button onClick={handleRenameCancel} className="icon-btn-small cancel" title="Cancel">
                        ✕
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="file-name-container">
                    <span className="file-name">{currentFile.name}</span>
                    <button onClick={handleRename} className="rename-btn" title="Rename file">
                      ✏️
                    </button>
                  </div>
                )}
              </div>

              <div className="actions">
                <button onClick={handleFormat} className="action-btn">
                  🎨 Format
                </button>
                <button onClick={handleSaveLocal} className="action-btn">
                  💾 Save Locally
                </button>
                {cloudStatus?.enabled && (
                  <button onClick={handleSaveToCloud} className="action-btn cloud-btn">
                    ☁️ Save to Cloud
                  </button>
                )}
                <label className="action-btn">
                  <input
                    type="file"
                    accept=".xml,.bxf"
                    onChange={handleFileInput}
                    style={{ display: 'none' }}
                  />
                  📂 Open New File
                </label>
              </div>
            </div>
          )}

          {cloudStatus?.enabled && (
            <div className="cloud-section">
              <h3>Cloud Storage</h3>
              <button
                onClick={() => setShowCloudPanel(!showCloudPanel)}
                className="action-btn cloud-btn"
              >
                {showCloudPanel ? '✕ Close' : '☁️ Show Cloud Files'}
              </button>

              {showCloudPanel && (
                <div className="cloud-files-list">
                  {cloudFiles.length === 0 ? (
                    <p className="empty-message">No files in cloud</p>
                  ) : (
                    cloudFiles.map((file) => (
                      <div key={file.key} className="cloud-file-item">
                        <div className="cloud-file-info">
                          <span className="file-icon">📄</span>
                          <div className="cloud-file-details">
                            <span className="cloud-file-name">{file.key}</span>
                            <span className="cloud-file-meta">
                              {formatFileSize(file.size)}
                            </span>
                          </div>
                        </div>
                        <div className="cloud-file-actions">
                          <button
                            onClick={() => handleLoadFromCloud(file.key)}
                            className="icon-btn"
                            title="Load file"
                          >
                            📥
                          </button>
                          <button
                            onClick={() => handleDeleteFromCloud(file.key)}
                            className="icon-btn delete-btn"
                            title="Delete file"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="error-message">
              ⚠️ {error}
            </div>
          )}
        </div>
      </div>

      <div className="main-content">
        {!currentFile ? (
          <div
            className={`drop-zone ${isDragging ? 'dragging' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
          >
            <div className="drop-zone-content">
              <div className="drop-icon">📁</div>
              <h2>Drag and drop BXF file here</h2>
              <p>or</p>
              <label className="file-input-label">
                <input
                  type="file"
                  accept=".xml,.bxf"
                  onChange={handleFileInput}
                  style={{ display: 'none' }}
                />
                Select file from computer
              </label>
              <p className="file-types">Supports .xml and .bxf files</p>
              {cloudStatus?.enabled && (
                <>
                  <p>or</p>
                  <button
                    onClick={() => setShowCloudPanel(true)}
                    className="file-input-label"
                  >
                    ☁️ Load from cloud
                  </button>
                </>
              )}
            </div>
          </div>
        ) : loading ? (
          <div className="loading">
            <div className="spinner"></div>
            <p>Processing...</p>
          </div>
        ) : (
          <div className="editor-container">
            <div className="editor-header">
              <span className="editor-title">{currentFile.name}</span>
              <div className="editor-actions">
                <button onClick={handleFormat} title="Format (Ctrl+Shift+F)">
                  Format
                </button>
                <button onClick={handleSaveLocal} title="Save locally">
                  Save Locally
                </button>
                {cloudStatus?.enabled && (
                  <button onClick={handleSaveToCloud} title="Save to cloud" className="cloud-btn">
                    ☁️ Save to Cloud
                  </button>
                )}
              </div>
            </div>
            <Editor
              height="calc(100vh - 60px)"
              defaultLanguage="xml"
              value={currentFile.content}
              theme="vs-dark"
              onMount={handleEditorDidMount}
              options={{
                minimap: { enabled: true },
                fontSize: 14,
                wordWrap: 'on',
                scrollBeyondLastLine: false,
                automaticLayout: true,
                formatOnPaste: true,
                formatOnType: true,
                tabSize: 2,
                insertSpaces: true,
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default App
