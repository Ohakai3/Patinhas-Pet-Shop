import { useState } from "react";
import { 
  useListBookings, 
  useUpdateBookingStatus, 
  useDeleteBooking,
  getListBookingsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatBRL } from "@/lib/format";
import { MessageCircle, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { ListBookingsStatus, UpdateBookingStatusBodyStatus } from "@workspace/api-client-react";

export default function AdminBookings() {
  const [filter, setFilter] = useState<string>("all");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const queryParams = filter === "all" ? {} : { status: filter as ListBookingsStatus };
  const { data: bookings, isLoading } = useListBookings(queryParams, { query: { queryKey: getListBookingsQueryKey(queryParams) }});
  
  const updateStatus = useUpdateBookingStatus();
  const deleteBooking = useDeleteBooking();

  const handleStatusChange = (id: number, newStatus: string) => {
    updateStatus.mutate(
      { id, data: { status: newStatus as UpdateBookingStatusBodyStatus } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListBookingsQueryKey() });
          toast({ title: "Status atualizado com sucesso." });
        }
      }
    );
  };

  const handleDelete = (id: number) => {
    if (confirm("Tem certeza que deseja excluir este agendamento?")) {
      deleteBooking.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListBookingsQueryKey() });
            toast({ title: "Agendamento excluído." });
          }
        }
      );
    }
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { label: string, variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
      pending: { label: 'Pendente', variant: 'secondary' },
      confirmed: { label: 'Confirmado', variant: 'default' },
      completed: { label: 'Concluído', variant: 'outline' },
      cancelled: { label: 'Cancelado', variant: 'destructive' },
    };
    const mapped = map[status] || { label: status, variant: 'outline' };
    return <Badge variant={mapped.variant}>{mapped.label}</Badge>;
  };

  const openWhatsApp = (phone: string, customerName: string, serviceNames: string[], dateStr: string) => {
    const digits = phone.replace(/\D/g, "");
    const formattedDate = formatDate(dateStr);
    const servicesList = serviceNames.join(", ");
    const text = encodeURIComponent(
      `Olá ${customerName}, confirmando o agendamento de ${servicesList} para ${formattedDate}.`,
    );
    window.open(`https://wa.me/${digits}?text=${text}`, "_blank");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Agendamentos</h1>
        
        <Tabs value={filter} onValueChange={setFilter}>
          <TabsList>
            <TabsTrigger value="all">Todos</TabsTrigger>
            <TabsTrigger value="pending">Pendentes</TabsTrigger>
            <TabsTrigger value="confirmed">Confirmados</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Cliente / Contato</TableHead>
              <TableHead>Pet</TableHead>
              <TableHead>Serviço</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8">Carregando...</TableCell>
              </TableRow>
            ) : bookings?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Nenhum agendamento encontrado.</TableCell>
              </TableRow>
            ) : (
              bookings?.map((booking) => (
                <TableRow key={booking.id}>
                  <TableCell className="font-medium whitespace-nowrap">
                    {formatDate(booking.scheduledAt)}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{booking.customerName}</div>
                    <div className="text-sm text-muted-foreground">{booking.customerPhone}</div>
                  </TableCell>
                  <TableCell>
                    <div>{booking.petName}</div>
                    <div className="text-xs text-muted-foreground">{booking.petType}</div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-0.5">
                      {booking.services.map((s) => (
                        <div key={s.serviceId} className="text-sm">
                          {s.serviceName}
                        </div>
                      ))}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {booking.services.length} item(ns) · {formatBRL(booking.totalPrice)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Select
                        value={booking.status}
                        onValueChange={(val) => handleStatusChange(booking.id, val)}
                        disabled={updateStatus.isPending}
                      >
                        <SelectTrigger className="w-[130px] h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pendente</SelectItem>
                          <SelectItem value="confirmed">Confirmado</SelectItem>
                          <SelectItem value="completed">Concluído</SelectItem>
                          <SelectItem value="cancelled">Cancelado</SelectItem>
                        </SelectContent>
                      </Select>
                      <div className="hidden sm:block">
                         {getStatusBadge(booking.status)}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-[#25D366] hover:text-[#128C7E] hover:bg-[#25D366]/10"
                        title="Enviar WhatsApp"
                        onClick={() => openWhatsApp(booking.customerPhone, booking.customerName, booking.services.map((s) => s.serviceName), booking.scheduledAt)}
                      >
                        <MessageCircle className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(booking.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
