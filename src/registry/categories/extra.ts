import { workerTool } from '../helpers'
export const extraTools = [
  workerTool('create-zip', 'Create ZIP', 'archive', 'archive-worker', 'create-zip', ['*/*'], [], ['extract-zip']),
  workerTool('extract-zip', 'Extract ZIP', 'archive', 'archive-worker', 'extract-zip', ['application/zip'], [], ['create-zip']),
]
