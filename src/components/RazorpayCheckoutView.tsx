import React from 'react';
import { View, StyleSheet, Modal, ActivityIndicator, TouchableOpacity, Text } from 'react-native';
import { WebView } from 'react-native-webview';
import { X } from 'lucide-react-native';
import { Theme } from '../theme/theme';

interface RazorpayCheckoutViewProps {
  visible: boolean;
  orderId: string;
  amount: number; // in rupees
  payerName: string;
  payerEmail: string;
  payerPhone: string;
  onSuccess: (paymentId: string, orderId: string, signature: string) => void;
  onCancel: (errorMsg?: string) => void;
}

export default function RazorpayCheckoutView({
  visible,
  orderId,
  amount,
  payerName,
  payerEmail,
  payerPhone,
  onSuccess,
  onCancel
}: RazorpayCheckoutViewProps) {
  
  // Amount in paisa
  const amountPaisa = Math.round(amount * 100);

  // Razorpay Key ID (usually stored in config or env)
  const razorpayKeyId = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_KMTConnect123';

  // Secure HTML loader script
  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            margin: 0;
            padding: 0;
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            background-color: #F3F4F6;
          }
          .loader-container {
            text-align: center;
          }
          .loader {
            border: 4px solid #f3f3f3;
            border-top: 4px solid #16A34A;
            border-radius: 50%;
            width: 40px;
            height: 40px;
            animation: spin 1s linear infinite;
            margin: 0 auto 16px;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          h3 {
            color: #374151;
            font-size: 16px;
            margin: 0;
            font-weight: 600;
          }
          p {
            color: #6B7280;
            font-size: 14px;
            margin: 8px 0 0;
          }
        </style>
        <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
      </head>
      <body>
        <div class="loader-container">
          <div class="loader"></div>
          <h3>Connecting Secure Gateway...</h3>
          <p>Processing ₹${amount.toFixed(2)} payment</p>
        </div>

        <script>
          window.onload = function() {
            try {
              var options = {
                "key": "${razorpayKeyId}",
                "amount": ${amountPaisa},
                "currency": "INR",
                "name": "KMT Connect",
                "description": "Transit Ticket Purchase",
                "order_id": "${orderId}",
                "handler": function (response) {
                  window.ReactNativeWebView.postMessage(JSON.stringify({
                    status: 'success',
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_signature: response.razorpay_signature
                  }));
                },
                "prefill": {
                  "name": "${payerName}",
                  "email": "${payerEmail}",
                  "contact": "${payerPhone}"
                },
                "theme": {
                  "color": "#16A34A"
                },
                "modal": {
                  "ondismiss": function() {
                    window.ReactNativeWebView.postMessage(JSON.stringify({
                      status: 'cancelled',
                      error: 'User dismissed the payment checkout frame.'
                    }));
                  }
                }
              };
              
              var rzp = new Razorpay(options);
              
              rzp.on('payment.failed', function (response) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  status: 'failed',
                  error: response.error.description || 'Payment transaction failed.'
                }));
              });
              
              rzp.open();
            } catch (err) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                status: 'error',
                error: err.message
              }));
            }
          }
        </script>
      </body>
    </html>
  `;

  const handleMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.status === 'success') {
        onSuccess(data.razorpay_payment_id, data.razorpay_order_id, data.razorpay_signature);
      } else if (data.status === 'cancelled') {
        onCancel('Payment cancelled by user.');
      } else {
        onCancel(data.error || 'Payment transaction failed.');
      }
    } catch (e) {
      console.warn("Failed to parse Razorpay WebView message:", e);
      onCancel('Invalid message callback from payment gateway.');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={() => onCancel('Payment aborted by hardware back button.')}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Secure Payment Checkout</Text>
          <TouchableOpacity onPress={() => onCancel('Payment checkout cancelled.')} style={styles.closeBtn} activeOpacity={0.7}>
            <X size={20} color={Theme.Colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* WebView portal */}
        <View style={styles.webContainer}>
          <WebView
            source={{ html: htmlContent }}
            originWhitelist={['*']}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            renderLoading={() => (
              <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color={Theme.Colors.primaryGreen} />
              </View>
            )}
            onMessage={handleMessage}
            style={styles.webView}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Theme.Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Theme.Colors.border,
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
    textTransform: 'uppercase',
  },
  closeBtn: {
    padding: Theme.Spacing.xs,
    backgroundColor: '#F3F4F6',
    borderRadius: Theme.BorderRadius.round,
  },
  webContainer: {
    flex: 1,
    position: 'relative',
  },
  webView: {
    flex: 1,
  },
  loaderContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 99,
  },
});
