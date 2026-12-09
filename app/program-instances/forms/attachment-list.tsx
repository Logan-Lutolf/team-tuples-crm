import { AttachmentCard } from "@/components/custom/attachment-card"
import { AttachmentGroup } from "@/components/ui/attachment"
import { AttachmentItem, isSaved } from "@/app/types"

export default function AttachmentList({
    attachments,
    onRemove,
}: {
    attachments: AttachmentItem[]
    onRemove?: (index: number) => void
}) {
    if (attachments.length === 0) {
        return <p className="text-sm text-muted-foreground">No attachments yet.</p>
    }

    return (
        <div className="flex flex-row justify-evenly gap-2">
            <AttachmentGroup>
                {attachments.map((attachment, i) => (
                    <AttachmentCard
                        key={
                            isSaved(attachment)
                                ? `saved-${attachment.id}`
                                : `${attachment.name}-${attachment.lastModified}-${i}`
                        }
                        attachment={attachment}
                        onRemove={onRemove ? () => onRemove(i) : undefined}
                    />
                ))}
            </AttachmentGroup>
        </div>
    )
}