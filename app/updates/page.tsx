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
                        <ul className="list-disc list-inside pl-5">
                            <li>Added an update panel to the dashboard.</li>
                            <li className="font-semibold">This is now deprecated.</li>
                        </ul>
                        <br/>
                        
                        <h3 className="underline">Branches:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>Branch page now displays a grid of all nine branches.</li>
                            <li>If you click a branch, it will take you to the details page for that branch.</li>
                        </ul>
                        <br/>

                        <h3 className="underline">Data Table Changes:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>You can now select which columns you'd like to see in a given data table!</li>
                            <li>Optimized table search by using the built-in table feature rather than a search query.</li>
                            <li>The organization page has been converted to use the standard data table component.</li>
                        </ul>
                    </AccordionContent>
                </AccordionItem>
                <AccordionItem>
                    <AccordionTrigger>30/11/2026</AccordionTrigger>
                    <AccordionContent>
                        <h3 className="underline">OTP Fixes:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>Fixed a bug where the OTP changing form would not change your password.</li>
                            <li>Fixed a bug where the OTP changing form would not redirect you to the dashboard page on success.</li>
                        </ul>
                        <br/>
                        
                        <h3 className="underline">Program and Municipality Pages:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>Both the program and municipality pages have been converted to use the standard data table component.</li>
                            <li>All tables now have a consistent look and feel across the application.</li>
                            <li>Detail pages for programs and municipalities have been implemented (Program details page still needs some work though).</li>
                        </ul>
                    </AccordionContent>
                </AccordionItem>
                <AccordionItem>
                    <AccordionTrigger>01/12/2026</AccordionTrigger>
                    <AccordionContent>
                        <h3 className="underline">Employees:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>Updated all employee endpoints to be more consistent and reusable.</li>
                            <li>Employee deletion is now a dialog instead of a page.</li>
                            <li>Fixed bug where employees were not able to be deleted.</li>
                            <li>Created new endpoint for changing employee name and role.</li>
                            <li>Selection list for editing employee roles now renders employee roles rather than contact roles.</li>
                        </ul>
                        <br/>

                        <h3 className="underline">CC Tracking:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>CC the CRM tracking address in your outgoing emails to have them tracked and logged in the contact history of any matches.</li>
                            <li>Click Email and then View all emails to see who sent which tracked email and when, as well as to whom.</li>
                        </ul>
                        <br/>

                        <h3 className="underline">SmartEmailing:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>See the newsletter history in the contacts' details and filter the contacts according to the mailing list, subscriptions, bounces, opens, and clicks.</li>
                        </ul>
                        <br/>

                        <h3 className="underline">MCP Server:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li> Claude connector enables you to find schools, school contacts, and programs, and to preview and approve spreadsheets imported into the school, contact, and participation tables.</li>
                        </ul>
                        <br/>

                        <h3 className="underline">Settings:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>Added light and dark mode switch.</li>
                            <li>Improved the layout and design of the settings dialog (specifically changing pfp).</li>
                        </ul>
                    </AccordionContent>
                </AccordionItem>
                <AccordionItem>
                    <AccordionTrigger>05/12/2026</AccordionTrigger>
                    <AccordionContent>
                        <h3 className="underline">Participations:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>Files can now be added to a given participation on its creation.</li>
                            <li>Files related to a participation can be viewed in their participation's details page.</li>
                            <li>Any uploaded files are stored in an AWS S3 bucket (this will need to be changed after we leave, since it is my own bucket right now)</li>
                            <li>File deletion is coming soon for Admins.</li>
                        </ul>
                        <br/>

                        <h3 className="underline">Bug Fixes:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>The organization table row's “View Details” button no longer incorrectly links to a contact instead of an organization.</li>
                            <li>Fixed hydration error that caused rendering issues on some pages.</li>
                        </ul>
                        <br/>

                        <h3 className="underline">Settings:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>Made visual improvements to the user settings dialog.</li>
                            <li>Users can now switch between dark and light mode (dark node colors are placeholders).</li>
                        </ul>
                    </AccordionContent>
                </AccordionItem>
                <AccordionItem>
                    <AccordionTrigger>07/12/2026</AccordionTrigger>
                    <AccordionContent>
                        <h3 className="underline">Bug Fixes:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>Deleting a participation no longer takes you to a “Record Not Found” page.</li>
                            <li>Fixed bug in participation endpoints that prevented deletion.</li>
                            <li>AWS errors have been patched up.</li>
                        </ul>
                        <br/>

                        <h3 className="underline">Login Page:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li>The login page has been reworked to look a lot nicer!</li>
                            <li>Shoutout to Mira for rush-ordering the new design.</li>
                        </ul>
                        <br/>

                        {/* <h3 className="underline">Participations:</h3>
                        <ul className="list-disc list-inside pl-5">
                            <li></li>
                        </ul>
                        <br/> */}
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
        </div>
    )
}