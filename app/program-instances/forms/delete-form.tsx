'use client'

import { Field, FieldLabel } from "@/components/ui/field";
import { deleteEmployee } from "../../actions/employee";
import { Input } from "@/components/ui/input";
import { DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { showToast } from "@/lib/utils";
import { deleteParticipation } from "@/app/actions/participation";



interface DeleteParticipationFormProps {
    id: number;
    name: string;
    onSuccess?: () => void;
}

export function DeleteParticipationForm({ id, name, onSuccess }: DeleteParticipationFormProps) {
    
    
    async function handleSubmit(formData: FormData) {
        if (formData.get("confirm-delete") !== "delete") {
            showToast("Invalid Confirmation", "Please type 'delete' to confirm deletion.", "warning");
            return;
        }
        else {
            const result = await deleteParticipation(formData);
            if (result.success) {
                showToast("Participation Deleted", `Participation ${name} has been deleted successfully.`);
            } else {
                showToast("Delete Failed", result.message, "error");
            }
            onSuccess?.();
        }
    }
    
    return(
        <form action={handleSubmit}>
            <Input type="hidden" name="participationId" value={id} />
            <Field>
                <FieldLabel>
                    Are you sure you want to delete {name}? Related schools, contacts, employees, programs, branches, and municipalities are kept. Their links to this record are cleared automatically. Assignment and join records belonging to this record are removed. This action cannot be undone.
                    <br/> If so, type &apos;delete&apos; to confirm.
                </FieldLabel>
                <Input 
                    name='confirm-delete'
                    type='text'
                    required
                />
            </Field>
            <div className="flex flex-row justify-end gap-4 mt-3">
                <DialogClose render={<Button>Cancel</Button>}/>
                <Button type='submit' variant={"destructive"}>Delete</Button>
            </div>
            
        </form>
    )
}