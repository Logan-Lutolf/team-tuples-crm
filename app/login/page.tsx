import Image from "next/image"
import { LoginForm } from "./login-form"

export default function LoginPage() {
    return (
        <div className="flex items-center justify-center w-full h-full">
            <div className="relative w-md">
                <div className="absolute inset-0 translate-x-4 translate-y-4 bg-black" />
                
                <div className="relative">
                <LoginForm />
                </div>
            </div>
        </div>
    )
}