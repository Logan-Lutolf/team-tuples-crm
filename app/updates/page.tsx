import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";



export default function UpdatesPage() {
    return (
        <div className="flex flex-col p-24">
            <h1 className="text-2xl font-semibold mb-4">Updates</h1>
            <Accordion className="rounded-2xl border p-3">
                <AccordionItem>
                    <AccordionTrigger>25/11/2026</AccordionTrigger>
                    <AccordionContent>
                        <h3 className="underline">Update Panel:</h3>
                        <p>The dashboard now has this simple update section. We will use this to notify you all of any changes we make.
                            <br/>
                            That way, if you are coming back to test the app after some time, you'll know what's new!
                        </p>
                    
                        <h3 className="underline">Branches:</h3>
                        <p>The branch page no longer has a table. Instead, it displays a grid of all nine branches.
                            <br/>
                            If you click a branch, it will take you to the details page for that branch.
                        </p>
                        
                        <h3 className="underline">Column Visibility:</h3>
                        <p>You can now select which columns you'd like to see in a given data table!
                            <br/>
                            Let us know if you want us to add specific columns to any given table.
                        </p>
                        
                        <h3 className="underline">Table Filtering/Search:</h3>
                        <p>Optimized table search by using the built-in table feature rather than a search query.
                            <br/>
                            We will be adding more options to search by, such as email, phone, etc.
                        </p>
                        
                        <h3 className="underline">Organization Page:</h3>
                        <p>Converted organization page and respective table to the correct type of data table.</p>
                    </AccordionContent>
                </AccordionItem>
                <AccordionItem>
                    <AccordionTrigger>30/11/2026</AccordionTrigger>
                    <AccordionContent>
                        <h3 className="underline">OTP Fixes:</h3>
                        <p>The OTP changing form should now change your password correctly, and immediately redirect you to the dashboard page on success.</p>

                        <h3 className="underline">Program and Municipality Tables:</h3>
                        <p>Both of these pages have had their tables converted to the standard data table component we use. Now all tables work exactly the same site-wide.</p>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
        </div>
    )
}