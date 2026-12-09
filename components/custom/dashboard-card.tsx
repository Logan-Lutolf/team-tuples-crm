import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card"


interface DashboardCardProps {
    title?: string
    desc?: string
    number?: number
    numberDesc?: string
    content?: React.ReactNode
    icon?: React.ReactNode
}

export function DashboardCard(props: DashboardCardProps) {
    return (
        <div className="relative h-full mx-5 font-lora">
            <div className="absolute inset-0 translate-x-2 translate-y-2 bg-black" />
            <Card className="relative h-full rounded-none shadow-none">
                <CardHeader>
                    <CardTitle className="font-lora text-xl flex flex-row gap-2">
                        {props.icon}
                        {props.title}
                        </CardTitle>
                    <CardDescription>{props.desc}</CardDescription>
                </CardHeader>
                <CardContent>{props.content}</CardContent>
            </Card>
        </div>
    )
}