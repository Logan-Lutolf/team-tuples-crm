"use client"
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle, AttachmentTrigger } from "../ui/attachment";

import { useEffect, useState } from "react";
import { FileText, X } from "lucide-react";

function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function AttachmentCard({ attachment, onRemove }: { attachment: File, onRemove?: () => void }) {
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)

    // Create an object URL for image previews, and revoke it when the card goes away
    useEffect(() => {
        if (!attachment.type.startsWith("image/")) {
            setPreviewUrl(null)
            return
        }
        const url = URL.createObjectURL(attachment)
        setPreviewUrl(url)
        return () => URL.revokeObjectURL(url)
    }, [attachment])

    return (
        <Attachment>
            <AttachmentMedia>
                {previewUrl
                    ? <img src={previewUrl} alt={attachment.name} className="h-full w-full object-cover" />
                    : <FileText className="size-5" />}
            </AttachmentMedia>

            <AttachmentContent>
                <AttachmentTitle>{attachment.name}</AttachmentTitle>
                <AttachmentDescription>{formatSize(attachment.size)}</AttachmentDescription>
            </AttachmentContent>

            {onRemove && (
                <AttachmentActions>
                    <AttachmentAction type="button" aria-label={`Remove ${attachment.name}`} onClick={onRemove}>
                        <X className="size-4" />
                    </AttachmentAction>
                </AttachmentActions>
            )}
        </Attachment>
    )
}