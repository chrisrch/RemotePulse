import { ChangeEvent, useState } from 'react';

interface FileUploadProps {
  accept?: string;
  label?: string;
  onFileSelect: (file: File | null) => void;
}

export default function FileUpload({ accept = 'image/*', label = 'Upload photo', onFileSelect }: FileUploadProps) {
  const [preview, setPreview] = useState<string | null>(null);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setPreview(file ? URL.createObjectURL(file) : null);
    onFileSelect(file);
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      <input type="file" accept={accept} onChange={handleChange} className="block w-full text-sm" />
      {preview && <img src={preview} alt="Preview" className="h-32 w-32 rounded object-cover" />}
    </div>
  );
}
