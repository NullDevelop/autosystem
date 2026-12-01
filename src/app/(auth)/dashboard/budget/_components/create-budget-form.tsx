"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Image as ImageIcon,
  Loader2,
  Plus,
  PlusCircle,
  Trash2,
  User,
  UserPlus,
  Wrench,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/components/kibo-ui/combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import type { Customer, Product, Vehicle } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import { CreateCustomerForm } from "../../customer/_components/create-customer-form";
import { getCustomers } from "../../customer/_data-access/get-customers";
import { getProducts } from "../../product/_data-access/get-products";
import { CreateVehicleForm } from "../../vehicle/_components/create-vehicle-form";
import { getVehicles } from "../../vehicle/_data-access/get-vehicles";
import { createBudget } from "../_actions/create-budget";
import { uploadBudgetPhotos } from "../_actions/upload-budget-photos";

const formSchema = z.object({
  customerId: z.string().min(1, "Selecione um cliente."),
  vehicleId: z.string().min(1, "Selecione um veículo."),
  observacoes: z.string().optional(),
  profitMargin: z.number().min(0, "A margem de lucro não pode ser negativa."),
  kilometers: z.number(),
  fuelLevel: z.string(),
  checklist: z.any().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        productName: z.string().optional(),
        quantity: z.number().min(1),
        unitPrice: z.number().min(0),
      }),
    )
    .min(1, "Adicione pelo menos um item ao orçamento."),
});

const STEPS = [
  { id: 1, title: "Identificação", icon: User },
  { id: 2, title: "Anamnese", icon: ClipboardCheck },
  { id: 3, title: "Fotos", icon: Camera },
  { id: 4, title: "Itens e Serviços", icon: Wrench },
  { id: 5, title: "Revisão", icon: CheckCircle2 },
];

const CHECKLIST_ITEMS = [
  { id: "estepe", label: "Estepe" },
  { id: "macaco", label: "Macaco" },
  { id: "chave_roda", label: "Chave de Roda" },
  { id: "triangulo", label: "Triângulo" },
  { id: "extintor", label: "Extintor" },
  { id: "documento", label: "Documento" },
  { id: "radio", label: "Rádio/Painel" },
  { id: "tapetes", label: "Tapetes" },
];

export function CreateBudgetForm({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [selectedProduct, setSelectedProduct] = useState<string>("");
  const [selectedProductQuantity, setSelectedProductQuantity] =
    useState<number>(1);
  const [showCustomProductForm, setShowCustomProductForm] = useState(false);
  const [customProductName, setCustomProductName] = useState("");
  const [customProductPrice, setCustomProductPrice] = useState<number>(0);

  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);

  const [isCreateCustomerOpen, setIsCreateCustomerOpen] = useState(false);
  const [isCreateVehicleOpen, setIsCreateVehicleOpen] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      customerId: "",
      vehicleId: "",
      observacoes: "",
      profitMargin: 0,
      kilometers: 0,
      fuelLevel: "50",
      checklist: {
        estepe: false,
        macaco: false,
        chave_roda: false,
        triangulo: false,
        extintor: false,
        documento: false,
        radio: false,
        tapetes: false,
      },
      items: [],
    },
  });

  const { append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const [marginType, setMarginType] = useState<"percentage" | "manual">(
    "percentage",
  );
  const [manualLaborValue, setManualLaborValue] = useState<number>(0);

  const watchedItems = useWatch({ control: form.control, name: "items" }) || [];
  const profitMargin =
    useWatch({ control: form.control, name: "profitMargin" }) || 0;
  const customerId = useWatch({ control: form.control, name: "customerId" });
  const vehicleId = useWatch({ control: form.control, name: "vehicleId" });
  const kilometers = useWatch({ control: form.control, name: "kilometers" });

  const subtotal = useMemo(() => {
    return watchedItems.reduce((acc, item) => {
      const q = parseFloat(String(item.quantity)) || 0;
      const p = parseFloat(String(item.unitPrice)) || 0;
      return acc + q * p;
    }, 0);
  }, [watchedItems]);

  const marginValue = useMemo(() => {
    if (marginType === "percentage") {
      return subtotal * (Number(profitMargin) / 100);
    }
    return manualLaborValue;
  }, [marginType, profitMargin, subtotal, manualLaborValue]);

  const totalGeral = subtotal + marginValue;

  // Sincronizar profitMargin quando manualLaborValue muda
  useEffect(() => {
    if (marginType === "manual" && subtotal > 0) {
      const percentage = (manualLaborValue / subtotal) * 100;
      form.setValue("profitMargin", Number(percentage.toFixed(2)));
    }
  }, [manualLaborValue, subtotal, marginType, form]);

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => v.customerId === customerId);
  }, [vehicles, customerId]);

  const customerOptions = useMemo(
    () => customers.map((c) => ({ value: c.id, label: c.name })),
    [customers],
  );
  const vehicleOptions = useMemo(
    () =>
      filteredVehicles.map((v) => ({
        value: v.id,
        label: `${v.marca} ${v.model} (${v.licensePlate})`,
      })),
    [filteredVehicles],
  );
  const productOptions = useMemo(
    () =>
      products.map((p) => ({
        value: p.id,
        label: `${p.name} (${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(p.price)})`,
      })),
    [products],
  );

  const refreshData = useCallback(async () => {
    const [c, v, p] = await Promise.all([
      getCustomers(1, 100), // Aumentado para o combobox inicial
      getVehicles(),
      getProducts(1, 100), // Aumentado para o combobox inicial
    ]);
    setCustomers(c.customers || []);
    setVehicles(v || []);
    setProducts(p.products || []);
  }, []);

  useEffect(() => {
    if (open) refreshData();
    else {
      setCurrentStep(1);
      form.reset();
      // Limpar previews para evitar memory leak
      for (const url of photoPreviews) {
        URL.revokeObjectURL(url);
      }
      setPhotos([]);
      setPhotoPreviews([]);
    }
  }, [open, form, refreshData]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setPhotos((prev) => [...prev, ...files]);
      setPhotoPreviews((prev) => [
        ...prev,
        ...files.map((f) => URL.createObjectURL(f)),
      ]);
    }
  };

  const handleAddProduct = () => {
    if (showCustomProductForm) {
      if (!customProductName || customProductPrice <= 0) {
        toast.error("Preencha os dados do item");
        return;
      }
      append({
        productId: `custom-${Date.now()}`,
        productName: customProductName,
        quantity: Number(selectedProductQuantity),
        unitPrice: Number(customProductPrice),
      });
      setCustomProductName("");
      setCustomProductPrice(0);
      setShowCustomProductForm(false);
    } else {
      const p = products.find((p) => p.id === selectedProduct);
      if (!p) return;
      append({
        productId: p.id,
        productName: p.name,
        quantity: Number(selectedProductQuantity),
        unitPrice: Number(p.price),
      });
      setSelectedProduct("");
    }
    setSelectedProductQuantity(1);
    toast.success("Item adicionado");
  };

  const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 1));
  const nextStep = async () => {
    if (currentStep === 1) {
      const ok = await form.trigger(["customerId", "vehicleId"]);
      if (!ok) {
        toast.error("Selecione cliente e veículo");
        return;
      }
    }
    setCurrentStep((prev) => Math.min(prev + 1, 5));
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    try {
      const res = await createBudget(values);
      if (!res.success || !res.budgetId) {
        toast.error(res.message);
        setIsLoading(false);
        return;
      }
      if (photos.length > 0) {
        const fd = new FormData();
        fd.append("budgetId", res.budgetId);
        for (const f of photos) {
          fd.append("files", f);
        }
        await uploadBudgetPhotos(fd);
      }
      toast.success("Orçamento criado!");
      onOpenChange(false);
      router.refresh();
    } catch (_e) {
      toast.error("Erro ao salvar");
    } finally {
      setIsLoading(false);
    }
  }

  const handleFinalSubmit = async () => {
    const isValid = await form.trigger();
    if (!isValid) {
      console.log(form.formState.errors);
      toast.error("Verifique os campos obrigatórios.");
      return;
    }
    form.handleSubmit(onSubmit)();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-4xl w-[90vw] max-h-[95vh] flex flex-col p-0 overflow-hidden border-border bg-card">
          <DialogHeader className="p-6 border-b border-border bg-muted/50">
            <div className="flex items-center gap-4 mb-4">
              {STEPS.map((s) => (
                <div
                  key={s.id}
                  className={`flex items-center gap-2 transition-all ${currentStep === s.id ? "text-primary" : currentStep > s.id ? "text-success" : "text-muted-foreground"}`}
                >
                  <div
                    className={`size-8 rounded-full border-2 flex items-center justify-center font-bold text-xs ${currentStep === s.id ? "border-primary bg-primary/10" : currentStep > s.id ? "border-success bg-success/12" : "border-border"}`}
                  >
                    {currentStep > s.id ? (
                      <CheckCircle2 className="size-4" />
                    ) : (
                      s.id
                    )}
                  </div>
                  <span className="hidden md:block text-xs font-bold tracking-tight">
                    {s.title}
                  </span>
                  {s.id < 5 && (
                    <div className="hidden md:block w-4 h-px bg-muted" />
                  )}
                </div>
              ))}
            </div>
            <DialogTitle className="text-xl font-semibold tracking-tight">
              {STEPS[currentStep - 1].title}
            </DialogTitle>
          </DialogHeader>

          <ScrollArea className="flex-1 p-6">
            <Form {...form}>
              <form
                id="budget-form"
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-6"
              >
                {currentStep === 1 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-right-4">
                    <FormField
                      control={form.control}
                      name="customerId"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <div className="flex justify-between items-center mb-1">
                            <FormLabel className="text-xs font-bold text-muted-foreground">
                              Cliente
                            </FormLabel>
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              onClick={() => setIsCreateCustomerOpen(true)}
                              className="h-auto p-0 text-xs font-bold text-primary"
                            >
                              <UserPlus className="size-3 mr-1" /> Novo
                            </Button>
                          </div>
                          <Combobox
                            data={customerOptions}
                            onValueChange={field.onChange}
                            value={field.value}
                            type="cliente"
                          >
                            <FormControl>
                              <ComboboxTrigger className="bg-muted/50 border-border h-12 text-foreground" />
                            </FormControl>
                            <ComboboxContent className="bg-card border-border">
                              <ComboboxInput placeholder="Pesquisar..." />
                              <ComboboxEmpty>Nada encontrado</ComboboxEmpty>
                              <ComboboxList>
                                <ComboboxGroup>
                                  {customerOptions.map((o) => (
                                    <ComboboxItem
                                      key={o.value}
                                      value={o.value}
                                      className="text-foreground hover:bg-muted"
                                    >
                                      {o.label}
                                    </ComboboxItem>
                                  ))}
                                </ComboboxGroup>
                              </ComboboxList>
                            </ComboboxContent>
                          </Combobox>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="vehicleId"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <div className="flex justify-between items-center mb-1">
                            <FormLabel className="text-xs font-bold text-muted-foreground">
                              Veículo
                            </FormLabel>
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              disabled={!customerId}
                              onClick={() => setIsCreateVehicleOpen(true)}
                              className="h-auto p-0 text-xs font-bold text-primary"
                            >
                              <PlusCircle className="size-3 mr-1" /> Novo
                            </Button>
                          </div>
                          <Combobox
                            data={vehicleOptions}
                            onValueChange={field.onChange}
                            value={field.value}
                            type="veículo"
                          >
                            <FormControl>
                              <ComboboxTrigger
                                className="bg-muted/50 border-border h-12 text-foreground"
                                disabled={!customerId}
                              />
                            </FormControl>
                            <ComboboxContent className="bg-card border-border">
                              <ComboboxInput placeholder="Pesquisar..." />
                              <ComboboxEmpty>Nada encontrado</ComboboxEmpty>
                              <ComboboxList>
                                <ComboboxGroup>
                                  {vehicleOptions.map((o) => (
                                    <ComboboxItem
                                      key={o.value}
                                      value={o.value}
                                      className="text-foreground hover:bg-muted"
                                    >
                                      {o.label}
                                    </ComboboxItem>
                                  ))}
                                </ComboboxGroup>
                              </ComboboxList>
                            </ComboboxContent>
                          </Combobox>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {currentStep === 2 && (
                  <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <FormField
                        control={form.control}
                        name="kilometers"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-bold text-muted-foreground">
                              Quilometragem
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                className="bg-muted/50 border-border h-12 text-foreground"
                                {...field}
                                onChange={(e) =>
                                  field.onChange(Number(e.target.value))
                                }
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="fuelLevel"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-bold text-muted-foreground mb-4">
                              Combustível ({field.value}%)
                            </FormLabel>
                            <FormControl>
                              <Slider
                                defaultValue={[Number(field.value)]}
                                max={100}
                                step={25}
                                className="py-4"
                                onValueChange={(v) =>
                                  field.onChange(v[0].toString())
                                }
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="space-y-4">
                      <h4 className="text-xs font-bold text-primary">
                        Checklist de Entrada
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {CHECKLIST_ITEMS.map((item) => {
                          const isChecked = form.watch(`checklist.${item.id}`);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                form.setValue(
                                  `checklist.${item.id}`,
                                  !isChecked,
                                )
                              }
                              className={cn(
                                "flex items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all font-bold text-sm",
                                isChecked
                                  ? "bg-primary/10 border-primary text-primary"
                                  : "bg-muted/50 border-border text-muted-foreground hover:border-border",
                              )}
                            >
                              {isChecked && <CheckCircle2 className="size-4" />}
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {currentStep === 3 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                    <div className="group relative border-2 border-dashed border-border rounded-3xl p-12 text-center hover:border-primary/50 transition-all bg-muted/50">
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        className="absolute inset-0 opacity-0 cursor-pointer z-10 h-full w-full"
                        onChange={handlePhotoChange}
                      />
                      <div className="flex flex-col items-center gap-4 relative z-0">
                        <div className="p-4 rounded-2xl bg-primary/10 text-primary">
                          <ImageIcon className="size-8" />
                        </div>
                        <p className="text-sm font-bold text-foreground">
                          Clique ou arraste fotos do veículo
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                      {photoPreviews.map((u) => (
                        <div
                          key={u}
                          className="group relative aspect-square rounded-2xl overflow-hidden border border-border"
                        >
                          {/* biome-ignore lint/performance/noImgElement: Using local blob URLs */}
                          <img
                            src={u}
                            alt="Preview"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const index = photoPreviews.indexOf(u);
                              setPhotos((p) =>
                                p.filter((_, idx) => idx !== index),
                              );
                              setPhotoPreviews((p) =>
                                p.filter((url) => url !== u),
                              );
                              URL.revokeObjectURL(u);
                            }}
                            className="absolute top-2 right-2 p-1.5 rounded-lg bg-destructive text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {currentStep === 4 && (
                  <div className="space-y-4 animate-in fade-in slide-in-from-right-4 overflow-y-auto max-h-[calc(80vh-180px)] pr-1">
                    <div className="p-3 rounded-xl bg-muted/50 border border-border space-y-3">
                      <h4 className="text-xs font-bold text-primary">
                        Adicionar Item
                      </h4>
                      {showCustomProductForm ? (
                        <div className="space-y-2">
                          <Input
                            value={customProductName}
                            onChange={(e) =>
                              setCustomProductName(e.target.value)
                            }
                            className="bg-muted/50 border-border h-10 text-foreground text-xs"
                            placeholder="Nome do serviço/peça..."
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              type="number"
                              value={customProductPrice || ""}
                              onChange={(e) =>
                                setCustomProductPrice(Number(e.target.value))
                              }
                              className="bg-muted/50 border-border h-10 text-foreground text-xs"
                              placeholder="Valor (R$)"
                            />
                            <Input
                              type="number"
                              value={selectedProductQuantity || 1}
                              onChange={(e) =>
                                setSelectedProductQuantity(
                                  Number(e.target.value),
                                )
                              }
                              className="bg-muted/50 border-border h-10 text-foreground text-xs"
                              placeholder="Qtd."
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="relative">
                            <Combobox
                              data={productOptions}
                              onValueChange={setSelectedProduct}
                              value={selectedProduct}
                              type="produto"
                            >
                              <FormControl>
                                <ComboboxTrigger className="bg-muted/50 border-border h-10 text-foreground text-xs" />
                              </FormControl>
                              <ComboboxContent className="bg-card border-border">
                                <ComboboxInput placeholder="Buscar..." />
                                <ComboboxList>
                                  <ComboboxGroup>
                                    {productOptions.map((o) => (
                                      <ComboboxItem
                                        key={o.value}
                                        value={o.value}
                                        className="text-foreground hover:bg-muted text-xs"
                                      >
                                        {o.label}
                                      </ComboboxItem>
                                    ))}
                                  </ComboboxGroup>
                                </ComboboxList>
                              </ComboboxContent>
                            </Combobox>
                          </div>
                          <Input
                            type="number"
                            value={selectedProductQuantity || 1}
                            onChange={(e) =>
                              setSelectedProductQuantity(Number(e.target.value))
                            }
                            className="bg-muted/50 border-border h-10 text-foreground text-xs"
                            placeholder="Quantidade"
                          />
                        </div>
                      )}
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          onClick={() =>
                            setShowCustomProductForm(!showCustomProductForm)
                          }
                          variant="outline"
                          className="flex-1 border-border text-muted-foreground text-xs font-bold h-9"
                        >
                          {showCustomProductForm ? "Estoque" : "Novo"}
                        </Button>
                        <Button
                          type="button"
                          onClick={handleAddProduct}
                          className="flex-1 h-9 text-xs font-bold"
                        >
                          <Plus className="size-3 mr-1" /> Add
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-bold text-muted-foreground">
                          Itens ({watchedItems.length})
                        </span>
                        {subtotal > 0 && (
                          <span className="text-xs font-bold text-primary">
                            {new Intl.NumberFormat("pt-BR", {
                              style: "currency",
                              currency: "BRL",
                            }).format(subtotal)}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1.5 max-h-[120px] overflow-y-auto">
                        {watchedItems.map((item, index) => (
                          <div
                            key={`${item.productId}-${index}`}
                            className="flex items-center justify-between p-2 rounded-lg bg-muted/50 border border-border"
                          >
                            <div className="flex-1 min-w-0 mr-2">
                              <p className="text-xs font-bold text-foreground truncate">
                                {item.productName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.quantity} x{" "}
                                {new Intl.NumberFormat("pt-BR", {
                                  style: "currency",
                                  currency: "BRL",
                                }).format(item.unitPrice)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-bold text-primary whitespace-nowrap">
                                {new Intl.NumberFormat("pt-BR", {
                                  style: "currency",
                                  currency: "BRL",
                                }).format(
                                  (parseFloat(String(item.quantity)) || 0) *
                                    (parseFloat(String(item.unitPrice)) || 0),
                                )}
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => remove(index)}
                                className="text-destructive hover:bg-destructive/12 h-7 w-7"
                              >
                                <Trash2 className="size-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                        {watchedItems.length === 0 && (
                          <div className="flex flex-col items-center justify-center py-4 text-muted-foreground">
                            <Wrench className="size-5 opacity-20" />
                            <p className="text-xs font-bold mt-1">
                              Nenhum item
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-muted/50 border border-border space-y-3">
                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-bold text-muted-foreground">
                          Margem / Mão de Obra
                        </span>
                        <div className="flex bg-card rounded-lg p-0.5 border border-border">
                          <button
                            type="button"
                            onClick={() => setMarginType("percentage")}
                            className={cn(
                              "flex-1 py-1.5 rounded-md text-xs font-bold transition-all",
                              marginType === "percentage"
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            %
                          </button>
                          <button
                            type="button"
                            onClick={() => setMarginType("manual")}
                            className={cn(
                              "flex-1 py-1.5 rounded-md text-xs font-bold transition-all",
                              marginType === "manual"
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            R$
                          </button>
                        </div>
                      </div>

                      {marginType === "percentage" ? (
                        <div className="relative">
                          <Input
                            type="number"
                            step="0.01"
                            className="bg-muted/50 border-border h-10 text-foreground text-sm pl-4 pr-8 font-bold"
                            placeholder="20"
                            {...form.register("profitMargin")}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-sm">
                            %
                          </span>
                        </div>
                      ) : (
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-sm">
                            R$
                          </span>
                          <Input
                            type="number"
                            step="0.01"
                            className="bg-muted/50 border-border h-10 text-foreground text-sm pl-8 font-bold"
                            placeholder="0,00"
                            value={manualLaborValue || ""}
                            onChange={(e) =>
                              setManualLaborValue(Number(e.target.value))
                            }
                          />
                        </div>
                      )}

                      <p className="text-xs font-bold text-primary/50">
                        +{" "}
                        {new Intl.NumberFormat("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(marginValue)}
                      </p>
                    </div>
                  </div>
                )}

                {currentStep === 5 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="p-6 rounded-3xl bg-muted/50 border border-border space-y-4">
                        <h4 className="text-xs font-bold text-primary">
                          Resumo
                        </h4>
                        <div className="space-y-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">
                              Cliente:
                            </span>
                            <span className="font-bold text-foreground">
                              {customers.find((c) => c.id === customerId)?.name}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">
                              Veículo:
                            </span>
                            <span className="font-bold text-foreground">
                              {
                                filteredVehicles.find((v) => v.id === vehicleId)
                                  ?.marca
                              }{" "}
                              {
                                filteredVehicles.find((v) => v.id === vehicleId)
                                  ?.model
                              }
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">KM:</span>
                            <span className="font-bold text-foreground">
                              {kilometers} KM
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="p-6 rounded-3xl bg-primary/5 border border-primary/20 space-y-4">
                        <h4 className="text-xs font-bold text-primary">
                          Financeiro
                        </h4>
                        <div className="space-y-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">
                              Subtotal:
                            </span>
                            <span className="font-bold text-foreground">
                              {new Intl.NumberFormat("pt-BR", {
                                style: "currency",
                                currency: "BRL",
                              }).format(subtotal)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">
                              Margem ({profitMargin}%):
                            </span>
                            <span className="font-bold text-foreground">
                              {new Intl.NumberFormat("pt-BR", {
                                style: "currency",
                                currency: "BRL",
                              }).format(marginValue)}
                            </span>
                          </div>
                          <div className="pt-2 border-t border-border flex justify-between items-end">
                            <span className="text-xs font-bold text-foreground">
                              Total Geral:
                            </span>
                            <span className="text-2xl font-bold text-primary">
                              {new Intl.NumberFormat("pt-BR", {
                                style: "currency",
                                currency: "BRL",
                              }).format(totalGeral)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <FormField
                      control={form.control}
                      name="observacoes"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-bold text-muted-foreground">
                            Notas Adicionais
                          </FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="..."
                              className="bg-muted/50 border-border min-h-[100px] text-foreground"
                              {...field}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                )}
              </form>
            </Form>
          </ScrollArea>

          <div className="p-6 border-t border-border flex justify-between bg-muted/50">
            <Button
              type="button"
              variant="ghost"
              onClick={prevStep}
              disabled={currentStep === 1 || isLoading}
              className="text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="mr-2 size-4" /> Voltar
            </Button>
            {currentStep < 5 ? (
              <Button type="button" onClick={nextStep}>
                Continuar <ArrowRight className="ml-2 size-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleFinalSubmit}
                disabled={isLoading}
                className=" px-8"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" /> ...
                  </>
                ) : (
                  "Finalizar e Abrir Orçamento"
                )}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <CreateCustomerForm
        open={isCreateCustomerOpen}
        onOpenChange={(o) => {
          setIsCreateCustomerOpen(o);
          if (!o) refreshData();
        }}
      />
      <CreateVehicleForm
        open={isCreateVehicleOpen}
        onOpenChange={(o) => {
          setIsCreateVehicleOpen(o);
          if (!o) refreshData();
        }}
        customers={customers}
      />
    </>
  );
}
