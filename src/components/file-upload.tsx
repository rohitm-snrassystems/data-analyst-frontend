"use client";

import { useCallback, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface FileUploadProps {
    onFileUploaded: (sessionId: string, filename: string) => void;
    apiUrl: string;
    disabled?: boolean;
}

export function FileUpload({ onFileUploaded, apiUrl, disabled }: FileUploadProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const uploadFile = useCallback(
        async (file: File) => {
            setError(null);
            setIsUploading(true);

            try {
                const formData = new FormData();
                formData.append("file", file);

                const res = await fetch(`${apiUrl}/upload`, {
                    method: "POST",
                    body: formData,
                });

                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.detail || "Upload failed");
                }

                const data = await res.json();
                onFileUploaded(data.session_id, data.filename);
            } catch (e) {
                setError(e instanceof Error ? e.message : "Upload failed");
            } finally {
                setIsUploading(false);
            }
        },
        [apiUrl, onFileUploaded]
    );

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files[0];
            if (file) uploadFile(file);
        },
        [uploadFile]
    );

    const handleFileSelect = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) uploadFile(file);
        },
        [uploadFile]
    );

    return (
        <Card
            className={`relative border-2 border-dashed transition-all duration-300 p-8 text-center cursor-pointer
        ${isDragging ? "border-primary bg-primary/5 scale-[1.02]" : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/30"}
        ${disabled ? "opacity-50 pointer-events-none" : ""}
      `}
            onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
        >
            <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.xlsm,.csv,.tsv"
                onChange={handleFileSelect}
                className="hidden"
            />

            <div className="flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                    {isUploading ? (
                        <svg className="w-7 h-7 text-primary animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                    ) : (
                        <svg className="w-7 h-7 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                        </svg>
                    )}
                </div>

                <div>
                    <p className="text-sm font-medium text-foreground">
                        {isUploading ? "Uploading..." : "Drop your file here or click to browse"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                        Supports Excel (.xlsx, .xls) and CSV files
                    </p>
                </div>

                <div className="flex gap-1.5">
                    <Badge variant="secondary" className="text-[10px]">.xlsx</Badge>
                    <Badge variant="secondary" className="text-[10px]">.csv</Badge>
                    <Badge variant="secondary" className="text-[10px]">.tsv</Badge>
                </div>
            </div>

            {error && (
                <p className="text-xs text-destructive mt-3 animate-in fade-in">{error}</p>
            )}
        </Card>
    );
}
