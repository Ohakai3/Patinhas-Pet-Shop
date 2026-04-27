import { useState } from "react";
import { useListServices, useCreateBooking, useGetSettings } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PawIcon } from "@/components/PawIcon";
import { formatBRL } from "@/lib/format";
import { Link } from "wouter";

const bookingSchema = z.object({
  customerName: z.string().min(2, "Nome é obrigatório"),
  customerPhone: z.string().min(8, "Telefone inválido"),
  petName: z.string().min(1, "Nome do pet é obrigatório"),
  petType: z.string().min(1, "Tipo do pet é obrigatório"),
  notes: z.string().optional(),
  serviceId: z.string().min(1, "Selecione um serviço"),
  scheduledAt: z.string().min(1, "Data é obrigatória"),
});

export default function Home() {
  const { data: services, isLoading: loadingServices } = useListServices();
  const { data: settings } = useGetSettings();
  const createBooking = useCreateBooking();
  const [successData, setSuccessData] = useState<{ whatsappUrl: string } | null>(null);

  const activeServices = services?.filter(s => s.active) || [];

  const form = useForm<z.infer<typeof bookingSchema>>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      petName: "",
      petType: "",
      notes: "",
      serviceId: "",
      scheduledAt: "",
    },
  });

  const onSubmit = (values: z.infer<typeof bookingSchema>) => {
    createBooking.mutate(
      {
        data: {
          ...values,
          serviceId: Number(values.serviceId),
        },
      },
      {
        onSuccess: (data) => {
          setSuccessData({ whatsappUrl: data.whatsappUrl });
          form.reset();
        },
      }
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="bg-primary text-primary-foreground py-16 px-4">
        <div className="max-w-5xl mx-auto flex flex-col items-center text-center">
          <PawIcon className="w-16 h-16 mb-6 text-primary-foreground/90" />
          <h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight">Patinhas</h1>
          <p className="text-xl md:text-2xl font-medium max-w-2xl text-primary-foreground/90">
            O petshop mais amigável do seu bairro. Cuidamos do seu melhor amigo com muito carinho!
          </p>
          <div className="mt-8 flex gap-4">
             <Button size="lg" variant="secondary" className="font-bold text-secondary-foreground" onClick={() => document.getElementById("agendar")?.scrollIntoView({ behavior: "smooth" })}>
               Agendar Agora
             </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-16">
        <section className="mb-20">
          <div className="flex justify-between items-end mb-8">
            <div>
              <h2 className="text-3xl font-bold text-foreground">Nossos Serviços</h2>
              <p className="text-muted-foreground mt-2">Escolha o melhor para o seu pet</p>
            </div>
            <Link href="/admin">
              <Button variant="outline" size="sm">Admin</Button>
            </Link>
          </div>
          
          {loadingServices ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map(i => (
                <Card key={i} className="animate-pulse">
                  <div className="h-48 bg-muted rounded-t-lg" />
                  <CardContent className="p-6">
                    <div className="h-6 bg-muted rounded w-2/3 mb-4" />
                    <div className="h-4 bg-muted rounded w-full mb-2" />
                    <div className="h-4 bg-muted rounded w-4/5" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : activeServices.length === 0 ? (
            <div className="text-center py-20 bg-muted/30 rounded-2xl border border-dashed">
              <PawIcon className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-50" />
              <h3 className="text-xl font-medium text-foreground mb-2">Nenhum serviço disponível</h3>
              <p className="text-muted-foreground">Volte mais tarde para conferir as novidades.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeServices.map(service => (
                <Card key={service.id} className="overflow-hidden hover-elevate transition-all border-border shadow-sm">
                  {service.imageUrl ? (
                    <img 
                      src={`/api/storage${service.imageUrl}`} 
                      alt={service.name} 
                      className="w-full h-48 object-cover"
                    />
                  ) : (
                    <div className="w-full h-48 bg-muted flex items-center justify-center">
                      <PawIcon className="w-12 h-12 text-muted-foreground/30" />
                    </div>
                  )}
                  <CardHeader>
                    <CardTitle className="text-xl">{service.name}</CardTitle>
                    <CardDescription className="line-clamp-2">{service.description}</CardDescription>
                  </CardHeader>
                  <CardFooter className="flex justify-between items-center bg-muted/10 pt-4 border-t">
                    <span className="font-bold text-primary">{formatBRL(service.price)}</span>
                    <span className="text-sm text-muted-foreground">{service.durationMinutes} min</span>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section id="agendar" className="max-w-2xl mx-auto">
          <Card className="shadow-lg border-primary/20">
            <CardHeader className="bg-primary/5 border-b pb-8">
              <CardTitle className="text-2xl text-center">Agende um Horário</CardTitle>
              <CardDescription className="text-center text-base">
                Preencha os dados abaixo para solicitar um agendamento.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-8">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="customerName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Seu Nome</FormLabel>
                          <FormControl>
                            <Input placeholder="Ex: Maria Silva" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="customerPhone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Telefone / WhatsApp</FormLabel>
                          <FormControl>
                            <Input placeholder="(11) 99999-9999" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="petName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nome do Pet</FormLabel>
                          <FormControl>
                            <Input placeholder="Ex: Rex" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="petType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tipo de Pet</FormLabel>
                          <FormControl>
                            <Input placeholder="Ex: Cachorro, Gato" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="serviceId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Serviço</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Selecione um serviço" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {activeServices.map(service => (
                              <SelectItem key={service.id} value={service.id.toString()}>
                                {service.name} - {formatBRL(service.price)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="scheduledAt"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Data e Hora</FormLabel>
                        <FormControl>
                          <Input type="datetime-local" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Observações (Opcional)</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Alguma recomendação especial para o seu pet?" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button 
                    type="submit" 
                    className="w-full text-lg h-12" 
                    disabled={createBooking.isPending}
                    data-testid="button-submit-booking"
                  >
                    {createBooking.isPending ? "Agendando..." : "Confirmar Agendamento"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="bg-muted py-12 mt-12 border-t">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <PawIcon className="w-8 h-8 mx-auto text-muted-foreground mb-4" />
          <h3 className="font-bold text-lg mb-2">{settings?.shopName || "Patinhas"}</h3>
          <p className="text-muted-foreground whitespace-pre-line">{settings?.address || "Venha nos visitar!"}</p>
        </div>
      </footer>

      <Dialog open={!!successData} onOpenChange={(open) => !open && setSuccessData(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl text-primary flex flex-col items-center">
              <PawIcon className="w-12 h-12 mb-2" />
              Agendamento Solicitado!
            </DialogTitle>
            <DialogDescription className="text-center text-base pt-2">
              Recebemos sua solicitação de agendamento. Para confirmar, envie uma mensagem para o nosso WhatsApp.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-center mt-6">
            <Button 
              size="lg" 
              className="w-full font-bold text-base"
              onClick={() => {
                if (successData) window.open(successData.whatsappUrl, '_blank');
                setSuccessData(null);
              }}
            >
              Enviar pelo WhatsApp
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
