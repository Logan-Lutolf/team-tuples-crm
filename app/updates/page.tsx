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
                        <ul className="list-disc pl-5 marker:text-black">
                            <li>Dashboard has simple update section (DEPRECATED)</li>
                        </ul>
                        <br/>
                    
                        <h3 className="underline">Branches:</h3>
                        <ul className="list-disc pl-5 marker:text-black">
                            <li>Branch page no longer has a table.</li>
                            <li>Page consists of a grid containing links to each branch's page</li>
                        </ul>
                        <br/>

                        <h3 className="underline">Table Changes:</h3>
                        <ul className="list-disc pl-5 marker:text-black">
                            <li>You can now select which columns you'd like to see in a given data table!</li>
                            <li>Optimized table search by using the built-in table feature rather than a search query. </li>
                            <li>Let us know if you want more filtering or column visibility options.</li>
                        </ul>
                        <br/>
                        
                        <h3 className="underline">Organization Page:</h3>
                        <ul className="list-disc pl-5 marker:text-black">
                            <li>Converted organization page table to standardized version of the data table</li>
                        </ul>
                    </AccordionContent>
                </AccordionItem>
                <AccordionItem>
                    <AccordionTrigger>30/11/2026</AccordionTrigger>
                    <AccordionContent>
                        <h3 className="underline">OTP Fixes:</h3>
                        <ul className="list-disc pl-5 marker:text-black">
                            <li>OTP form should now change password correctly</li>
                            <li>On form submission, you will be redirected to the dashboard immediately.</li>
                        </ul>
                        <br/>
                        
                        <h3 className="underline">Programs and Municipalities</h3>
                        <ul className="list-disc pl-5 marker:text-black">
                            <li>New creation forms/dialogs</li>
                            <li>Detail pages implemented (programs needs tables though)</li>
                            <li>Fixed deletion bugs for these types</li>
                            <li>Converted page tables to our standardized DataTable component, improving functionality</li>
                            <li>Updated database endpoints</li>
                        </ul>

                    </AccordionContent>
                </AccordionItem>
            </Accordion>
        </div>
    )
}