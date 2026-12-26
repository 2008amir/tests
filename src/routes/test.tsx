import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useSuspenseQuery, queryOptions } from '@tanstack/react-query';
import { useEffect } from 'react';
import { PublicLayout, PageIntro } from '@/components/public-layout';
import { QuestionForm } from '@/components/question-form';
import { useAccount } from '@/components/account-access';
import { getVisitorStats } from '@/lib/member.functions';
import { pageHead } from '@/lib/membership';
const visitorQuery=()=>queryOptions({queryKey:['visitor'],queryFn:()=>getVisitorStats(),staleTime:0});
export const Route=createFileRoute('/test')({head:()=>pageHead('Try a question','Try two free practice questions before creating your CBS Quiz Answers account.'),loader:({context})=>context.queryClient.ensureQueryData(visitorQuery()),errorComponent:({reset})=><main className="p-8"><p>Free tests could not be loaded.</p><button onClick={reset}>Try again</button><Link to="/"> Home</Link></main>,notFoundComponent:()=> <p>Test page not found.</p>,component:Test});
function Test(){const data=useSuspenseQuery(visitorQuery()).data;const {user,ready}=useAccount();const navigate=useNavigate();useEffect(()=>{if(user&&ready)void navigate({to:'/practice',replace:true});},[user,ready,navigate]);return <PublicLayout><main className="mx-auto max-w-3xl px-5 py-16"><PageIntro eyebrow="A LITTLE CLARITY, ON US" title="Let’s try a question." description="Two free questions. No account needed. After your browser’s two tests, log in to keep learning with daily answers and your own study space."/><QuestionForm remaining={data.remaining}/><p className="mt-5 text-center text-xs text-muted-foreground">This allowance is two tests total, not daily. Browser data clearing can reset the browser identifier.</p></main></PublicLayout>;}
