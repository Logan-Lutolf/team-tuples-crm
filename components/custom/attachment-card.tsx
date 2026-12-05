"use client"
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from "../ui/attachment"
import { useEffect, useState } from "react"
import { FileText, X } from "lucide-react"
import { AttachmentItem, isSaved } from "@/app/types"

function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function AttachmentCard({ attachment, onRemove }: { attachment: AttachmentItem, onRemove?: () => void }) {
    const [localUrl, setLocalUrl] = useState<string | null>(null)

    // Only local File objects need an object URL
    useEffect(() => {
        if (isSaved(attachment) || !attachment.type.startsWith("image/")) {
            setLocalUrl(null)
            return
        }
        const url = URL.createObjectURL(attachment)
        setLocalUrl(url)
        return () => URL.revokeObjectURL(url)
    }, [attachment])

    const isImage = attachment.type.startsWith("image/")
    const previewUrl = isSaved(attachment) ? (isImage ? attachment.url : null) : localUrl

    return (
        <Attachment>
            <AttachmentMedia>
                {previewUrl
                    ? <img src={previewUrl} alt={attachment.name} className="h-full w-full object-cover" />
                    : <FileText className="size-5" />}
            </AttachmentMedia>

            <AttachmentContent>
                <AttachmentTitle>
                    {isSaved(attachment)
                        ? <a href={attachment.url} target="_blank" rel="noreferrer" className="hover:underline">{attachment.name}</a>
                        : attachment.name}
                </AttachmentTitle>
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