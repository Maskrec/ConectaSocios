import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  StatusBar,
  Platform,
  Linking,
  Modal,
  TextInput
} from 'react-native';
import apiClient from '../api';
import { Ionicons } from '@expo/vector-icons';
import Alert from '../components/AlertPolyfill';

// --- PALETA DE COLORES COMERCIO ---
const THEME_COLOR = '#1ABC9C';      // Teal Principal
const THEME_LIGHT = '#E8F8F5';      // Fondo Suave
const DANGER_COLOR = '#E74C3C';     // Rojo para Cancelar

const CommerceOrderDetailScreen = ({ route, navigation }) => {
  const { orderId } = route.params;
  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPrepModalVisible, setIsPrepModalVisible] = useState(false);
  const [customPrepTime, setCustomPrepTime] = useState('15');
  const [isConfirming, setIsConfirming] = useState(false);

  const fetchOrderDetails = async () => {
    try {
      const response = await apiClient.get(`/pedidos/${orderId}/`);
      setOrder(response.data);
    } catch (error) {
      Alert.alert("Error", "No se pudo cargar el pedido.");
      navigation.goBack();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderDetails();
  }, []);

  const handleCancelOrder = () => {
    Alert.alert(
      "¿Cancelar Pedido?",
      "Esta acción es irreversible y notificará al cliente.",
      [
        { text: "No, mantener", style: "cancel" },
        { text: "Sí, Cancelar Pedido", style: "destructive", onPress: async () => {
            try {
              await apiClient.post(`/pedidos/${orderId}/cancelar-comercio/`);
              Alert.alert("Cancelado", "El pedido ha sido cancelado exitosamente.");
              navigation.goBack();
            } catch (error) {
              Alert.alert("Error", "No se pudo cancelar el pedido.");
            }
          }
        }
      ]
    );
  };

  const submitConfirmOrder = async (minutes) => {
    const parsedMinutes = parseInt(minutes, 10);
    if (!parsedMinutes || parsedMinutes <= 0) {
      Alert.alert("Tiempo inválido", "Ingresa un tiempo de preparación válido en minutos.");
      return;
    }
    setIsConfirming(true);
    try {
      await apiClient.post(`/pedidos/${orderId}/confirmar/`, {
        preparation_time_minutes: parsedMinutes,
      });
      setIsPrepModalVisible(false);
      Alert.alert("Pedido Confirmado", `Tiempo de preparación establecido en ${parsedMinutes} min.`);
      fetchOrderDetails();
    } catch (error) {
      Alert.alert("Error", error.response?.data?.error || "No se pudo confirmar el pedido.");
    } finally {
      setIsConfirming(false);
    }
  };

  // --- HELPER: Estilos de Estado ---
  const getStatusConfig = (status, prepTime = 0) => {
    switch (status) {
      case 'pending': return { color: '#F39C12', bg: '#FDEBD0', label: 'Pendiente de Confirmar', icon: 'time' };
      case 'accepted_by_commerce': return { color: '#16A085', bg: '#D1F2EB', label: 'En Preparación', icon: 'flame' };
      case 'accepted':
        return prepTime > 0
          ? { color: '#2980B9', bg: '#D6EAF8', label: 'Repartidor Asignado', icon: 'bicycle' }
          : { color: '#D35400', bg: '#FDEBD0', label: 'Repartidor Asignado (Falta Tiempo)', icon: 'time' };
      case 'in_progress': return { color: '#3498DB', bg: '#D6EAF8', label: 'En Camino', icon: 'navigate' };
      case 'delivered': return { color: '#2ECC71', bg: '#EAFAF1', label: 'Entregado', icon: 'checkmark-circle' };
      case 'cancelled': return { color: '#C0392B', bg: '#FADBD8', label: 'Cancelado', icon: 'close-circle' };
      default: return { color: '#7F8C8D', bg: '#F2F3F4', label: status, icon: 'help-circle' };
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.mainContainer, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={{color: '#fff', marginTop: 10}}>Cargando pedido...</Text>
      </View>
    );
  }

  if (!order) return null;

  const statusConfig = getStatusConfig(order.status, order.preparation_time_minutes);
  const canConfirmPrepTime = order.status === 'pending' || (order.status === 'accepted' && (!order.preparation_time_minutes || order.preparation_time_minutes === 0));

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor={THEME_COLOR} />

      {/* HEADER */}
      <View style={styles.headerContainer}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pedido #{order.id}</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* TARJETA BLANCA */}
      <View style={styles.whiteCard}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

          {/* 1. SECCIÓN DE ESTADO */}
          <View style={styles.statusSection}>
            <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
              <Ionicons name={statusConfig.icon} size={20} color={statusConfig.color} style={{marginRight: 8}} />
              <Text style={[styles.statusText, { color: statusConfig.color }]}>
                {statusConfig.label}
              </Text>
            </View>
            <Text style={styles.dateText}>{new Date(order.created_at).toLocaleString()}</Text>
          </View>

          <View style={styles.divider} />

          {/* 2. DATOS DE LOGÍSTICA */}
          {/* 2. DATOS DE LOGÍSTICA */}
          <Text style={styles.sectionTitle}>Detalles del Cliente y Entrega</Text>

          {order.is_guest && (
            <View style={{ backgroundColor: '#FDEDEC', borderColor: '#E74C3C', borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 12 }}>
              <Text style={{ color: '#C0392B', fontWeight: 'bold', fontSize: 12 }}>
                ⚠️ PEDIDO DE USUARIO INVITADO - Llama al cliente antes de enviar
              </Text>
            </View>
          )}

          <View style={styles.infoCard}>
            {/* Cliente */}
            <View style={styles.infoRow}>
              <View style={styles.iconBox}>
                <Ionicons name="person" size={18} color={THEME_COLOR} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Cliente</Text>
                <Text style={styles.infoValue}>
                  {order.customer_real_name || order.customer_name || order.guest_name || 'Cliente Invitado'}
                  {order.is_guest ? <Text style={{ color: '#E67E22', fontWeight: 'bold' }}> (Invitado)</Text> : null}
                </Text>
                {!order.is_guest && (
                  <Text style={{ fontSize: 13, color: '#666', marginTop: 1 }}>
                    Usuario: @{order.customer_username || order.customer_name || 'cliente'}
                  </Text>
                )}
                {(order.customer_phone || order.guest_phone) ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name="call-outline" size={14} color={THEME_COLOR} style={{ marginRight: 4 }} />
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#333' }}>
                        {order.customer_phone || order.guest_phone}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={{ backgroundColor: '#27AE60', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6, flexDirection: 'row', alignItems: 'center' }}
                      onPress={() => Linking.openURL(`tel:${order.customer_phone || order.guest_phone}`)}
                    >
                      <Ionicons name="call" size={13} color="#fff" style={{ marginRight: 4 }} />
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>Llamar</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Separador interno */}
            <View style={[styles.divider, { marginVertical: 10, width: '100%' }]} />

            {/* Repartidor */}
            <View style={styles.infoRow}>
              <View style={[styles.iconBox, { backgroundColor: order.courier_name ? THEME_LIGHT : '#f9f9f9' }]}>
                <Ionicons name="bicycle" size={18} color={order.courier_name ? THEME_COLOR : '#ccc'} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Repartidor</Text>
                <Text style={[styles.infoValue, !order.courier_name && { color: '#999', fontStyle: 'italic' }]}>
                  {order.courier_name || 'Buscando repartidor...'}
                </Text>
                {order.courier_phone ? (
                  <Text style={{ fontSize: 13, color: '#666', marginTop: 1 }}>Tel: {order.courier_phone}</Text>
                ) : null}
              </View>
            </View>
          </View>

          {/* Indicaciones especiales del pedido general si existen */}
          {order.special_instructions ? (
            <View style={styles.specialInstructionBox}>
              <Ionicons name="information-circle" size={20} color="#D35400" style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#A04000' }}>Instrucciones Especiales del Pedido:</Text>
                <Text style={{ fontSize: 13, color: '#D35400', marginTop: 2 }}>{order.special_instructions}</Text>
              </View>
            </View>
          ) : null}

          {/* 3. PRODUCTOS (COMANDA) */}
          <Text style={styles.sectionTitle}>Comanda (Cocina)</Text>
          <View style={styles.productsContainer}>
            {order.items.map((item, index) => {
              const productName = item.product ? item.product.name : (item.product_name || "Producto");
              return (
                <View key={index} style={styles.productRow}>
                  {/* Cantidad / Peso */}
                  <View style={styles.qtyBox}>
                    <Text style={styles.qtyText}>
                      {item.weight_purchased ? `${item.weight_purchased} kg` : `${parseInt(item.quantity || 1)}x`}
                    </Text>
                  </View>

                  {/* Detalles */}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productName}>{productName}</Text>
                    {item.selected_variant_name ? (
                      <Text style={{color: '#666', fontSize: 13, marginTop: 2}}>Tamaño: {item.selected_variant_name}</Text>
                    ) : null}
                    {item.selected_modifiers_json && item.selected_modifiers_json.length > 0 ? (
                      <Text style={{color: '#666', fontSize: 13, marginTop: 2}}>
                        Extras: {item.selected_modifiers_json.map(m => m.name).join(', ')}
                      </Text>
                    ) : null}
                    {item.combo_items_json && item.combo_items_json.length > 0 ? (
                      <View style={{ marginTop: 4, backgroundColor: '#FFF0F0', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FF6B6B' }}>
                          Incluye en paquete: {item.combo_items_json.map(c => `${c.quantity}x ${c.product_name || c.group_name}`).join(', ')}
                        </Text>
                      </View>
                    ) : null}
                    {/* Notas de personalización destacadas */}
                    {item.customization_details ? (
                      <View style={styles.noteContainer}>
                        <Ionicons name="alert-circle-outline" size={14} color="#D35400" style={{marginTop: 2, marginRight: 4}}/>
                        <Text style={styles.noteText}>{item.customization_details}</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Precio */}
                  <Text style={styles.priceText}>${parseFloat(item.price_at_purchase).toFixed(2)}</Text>
                </View>
              );
            })}

            {/* Desglose Financiero y Ticket */}
            <View style={styles.ticketSummaryContainer}>
              <View style={styles.ticketRow}>
                <Text style={styles.ticketLabel}>Subtotal de Productos:</Text>
                <Text style={styles.ticketValue}>${parseFloat(order.products_total || 0).toFixed(2)}</Text>
              </View>

              {order.discount_amount && parseFloat(order.discount_amount) > 0 ? (
                <View style={styles.ticketRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.ticketLabel, { color: '#E74C3C' }]}>
                      Descuento Cupón ({order.coupon_code || 'PROMO'}):
                    </Text>
                    <Text style={{ fontSize: 11, color: order.coupon_details?.funded_by === 'platform' ? '#27AE60' : '#E74C3C', fontWeight: 'bold', marginTop: 2 }}>
                      {order.coupon_details?.funded_by === 'platform' ? '✦ Financiado por ConectaLocal (No afecta tus ganancias)' : '• Descontado del Comercio'}
                    </Text>
                  </View>
                  <Text style={[styles.ticketValue, { color: '#E74C3C', fontWeight: 'bold' }]}>
                    -${parseFloat(order.discount_amount).toFixed(2)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.totalContainer}>
                <Text style={styles.totalLabel}>Total Final del Pedido:</Text>
                <Text style={styles.totalValue}>${parseFloat(order.final_total || 0).toFixed(2)}</Text>
              </View>
            </View>
          </View>

          {/* 4. BOTONES DE ACCIÓN */}
          <View style={styles.actionsContainer}>
            {canConfirmPrepTime && (
              <TouchableOpacity
                style={[styles.confirmButton, { marginBottom: 12 }]}
                onPress={() => setIsPrepModalVisible(true)}
              >
                <Ionicons name="flame-outline" size={24} color="#fff" />
                <Text style={styles.cancelButtonText}>
                  {order.status === 'accepted' ? 'Asignar Tiempo de Preparación' : 'Confirmar y Cocinar'}
                </Text>
              </TouchableOpacity>
            )}

            {order.status !== 'cancelled' && order.status !== 'delivered' && (
              <TouchableOpacity style={styles.cancelButton} onPress={handleCancelOrder}>
                <Ionicons name="close-circle-outline" size={24} color="#fff" />
                <Text style={styles.cancelButtonText}>Cancelar Pedido</Text>
              </TouchableOpacity>
            )}
          </View>

        </ScrollView>
      </View>

      <Modal visible={isPrepModalVisible} transparent animationType="fade" onRequestClose={() => setIsPrepModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Tiempo de Preparación (min)</Text>
            <Text style={styles.modalSubtitle}>
              El cliente y el repartidor recibirán este tiempo estimado.
            </Text>
            <View style={styles.presetRow}>
              {[10, 15, 25, 35].map((mins) => (
                <TouchableOpacity
                  key={mins}
                  style={styles.presetButton}
                  onPress={() => submitConfirmOrder(mins)}
                  disabled={isConfirming}
                >
                  <Text style={styles.presetButtonText}>{mins} min</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.modalInput}
              keyboardType="numeric"
              value={customPrepTime}
              onChangeText={setCustomPrepTime}
              placeholder="Otro tiempo (min)"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setIsPrepModalVisible(false)}>
                <Text style={{ color: '#555', fontWeight: 'bold' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmBtn}
                onPress={() => submitConfirmOrder(customPrepTime)}
                disabled={isConfirming}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>
                  {isConfirming ? 'Guardando...' : 'Confirmar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: THEME_COLOR },
  headerContainer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 40 : 60, paddingBottom: 20
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  backButton: { padding: 5 },

  whiteCard: { flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden' },
  scrollContent: { padding: 25, paddingBottom: 40 },

  // Estados
  statusSection: { alignItems: 'center', marginBottom: 10 },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 8,
    borderRadius: 20, marginBottom: 5
  },
  statusText: { fontWeight: 'bold', fontSize: 16 },
  dateText: { color: '#999', fontSize: 12 },

  divider: { height: 1, backgroundColor: '#f0f0f0', marginVertical: 15 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 10, marginTop: 5 },

  // Info Cards (Cliente/Repartidor)
  infoCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 15, borderWidth: 1, borderColor: '#eee',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, elevation: 1
  },
  infoRow: { flexDirection: 'row', alignItems: 'center' },
  iconBox: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: THEME_LIGHT,
    justifyContent: 'center', alignItems: 'center', marginRight: 12
  },
  infoLabel: { fontSize: 12, color: '#999' },
  infoValue: { fontSize: 15, fontWeight: '600', color: '#333' },

  specialInstructionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDF2E9',
    padding: 12,
    borderRadius: 12,
    marginTop: 15,
    borderWidth: 1,
    borderColor: '#F5CBA7',
  },

  // Productos
  productsContainer: { backgroundColor: '#f9f9f9', borderRadius: 12, padding: 15 },
  productRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 15 },
  qtyBox: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#eee', borderRadius: 6,
    paddingHorizontal: 8, paddingVertical: 2, marginRight: 10
  },
  qtyText: { fontWeight: 'bold', color: THEME_COLOR },
  productName: { fontSize: 15, color: '#333', fontWeight: '500' },
  priceText: { fontWeight: 'bold', color: '#555', marginLeft: 10 },

  // Notas
  noteContainer: {
    flexDirection: 'row', marginTop: 4, backgroundColor: '#FFF3E0', // Fondo naranja suave para alerta
    padding: 6, borderRadius: 6, alignSelf: 'flex-start'
  },
  noteText: { color: '#D35400', fontSize: 12, fontStyle: 'italic', flexShrink: 1 },

  // Total y Ticket
  ticketSummaryContainer: {
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10,
    marginTop: 10,
  },
  ticketRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ticketLabel: {
    fontSize: 14,
    color: '#555',
    fontWeight: '500',
  },
  ticketValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  totalContainer: {
    borderTopWidth: 1, borderTopColor: '#ddd', paddingTop: 12, marginTop: 5,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'
  },
  totalLabel: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  totalValue: { fontSize: 20, fontWeight: 'bold', color: THEME_COLOR },

  // Botones
  actionsContainer: { marginTop: 30 },
  confirmButton: {
    backgroundColor: THEME_COLOR, borderRadius: 15, height: 50,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    shadowColor: THEME_COLOR, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, elevation: 4
  },
  cancelButton: {
    backgroundColor: DANGER_COLOR, borderRadius: 15, height: 50,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    shadowColor: DANGER_COLOR, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, elevation: 4
  },
  cancelButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16, marginLeft: 8 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20
  },
  modalCard: { backgroundColor: '#fff', borderRadius: 18, padding: 20, width: '100%', maxWidth: 380 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 6 },
  modalSubtitle: { fontSize: 13, color: '#666', marginBottom: 14 },
  presetRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  presetButton: { backgroundColor: THEME_LIGHT, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10 },
  presetButtonText: { color: THEME_COLOR, fontWeight: 'bold', fontSize: 13 },
  modalInput: {
    borderWidth: 1, borderColor: '#ddd', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 16
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalCancelBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  modalConfirmBtn: { backgroundColor: THEME_COLOR, paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10 },
});

export default CommerceOrderDetailScreen;