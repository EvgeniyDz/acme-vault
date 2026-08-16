import { Download, FileText, Loader2, Share2, Upload, X } from "lucide-react";
import { formatSize } from "../../shared/format.js";
import type { FileItem } from "../../shared/types.js";

type PreviewProps = {
  file: FileItem;
  onClose: () => void;
  onAction: (action: string) => void;
};

export function FilePreview({ file, onClose, onAction }: PreviewProps) {
  return (
    <div className="preview">
      <div className="preview-top">
        <div>
          <FileText />
          <span>{file.name}</span>
        </div>
        <div>
          <button title="Share" onClick={() => onAction("share")}>
            <Share2 />
          </button>
          <a title="Download" href={`/api/files/${file.id}/content`} download>
            <Download />
          </a>
          <button onClick={onClose}>
            <X />
          </button>
        </div>
      </div>
      <iframe title={file.name} src={`/api/files/${file.id}/content`} />
      <div className="preview-meta">
        <b>Document details</b>
        <span>PDF document · {formatSize(file.size)}</span>
        <span>Modified {new Date(file.updatedAt).toLocaleString()}</span>
      </div>
    </div>
  );
}

export function UploadProgress({
  files,
  progress,
}: {
  files: File[];
  progress: number;
}) {
  return (
    <div className="upload-float">
      <div>
        <span className="upload-icon">
          <Upload />
        </span>
        <div>
          <b>
            Uploading {files.length} PDF{files.length > 1 ? "s" : ""}
          </b>
          <span>{progress}% complete</span>
        </div>
        <Loader2 className="spin" />
      </div>
      <div className="progress">
        <span style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
