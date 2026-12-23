import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from '@/api/apiConfig';
import { endpoints } from '@/api/endpoints';
import {
  AdjustStockInput,
  StockAdjustment,
  BusinessHour,
  BusinessReview,
  OwnerProductReview,
  BookingStatus,
  Coupon,
  CouponInput,
  CreateProviderRequest,
  DashboardBooking,
  DateHour,
  DateHourInput,
  Earnings,
  EarningsParams,
  ListProvidersParams,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductInput,
  Provider,
  ProviderBooking,
  ProviderOrder,
  Service,
  ServiceInput,
} from './types';
import { ApiEnvelope, Paginated } from '../types';

export const providerApi = createApi({
  reducerPath: 'providerApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: [
    'Providers',
    'Provider',
    'MyBusinesses',
    'MyBusiness',
    'MyBusinessBookings',
    'AllBookings',
    'MyOrders',
    'BusinessReviews',
    'DateHours',
    'Coupons',
    'MyEarnings',
    'AllCoupons',
    'AllReviews',
    'AllProductReviews',
    'StockAdjustments',
  ],
  endpoints: (builder) => ({
    getProviders: builder.query<Paginated<Provider>, ListProvidersParams | void>({
      query: (params) => ({
        endpoint: endpoints.providers,
        method: 'get',
        params: params ?? undefined,
      }),
      transformResponse: (res: ApiEnvelope<Paginated<Provider>>) => res.data,
      providesTags: ['Providers'],
    }),

    getProviderById: builder.query<Provider, string>({
      query: (id) => ({ endpoint: endpoints.providerById(id), method: 'get' }),
      transformResponse: (res: ApiEnvelope<Provider>) => res.data,
      providesTags: (_result, _error, id) => [{ type: 'Provider', id }],
    }),

    // Create a new business (a provider can own many).
    createProvider: builder.mutation<Provider, CreateProviderRequest>({
      query: (data) => ({ endpoint: endpoints.myProviders, method: 'post', data }),
      transformResponse: (res: ApiEnvelope<Provider>) => res.data,
      invalidatesTags: ['Providers', 'MyBusinesses'],
    }),

    // All businesses owned by the logged-in provider (businesses list).
    getMyBusinesses: builder.query<Provider[], void>({
      query: () => ({ endpoint: endpoints.myProviders, method: 'get' }),
      transformResponse: (res: ApiEnvelope<Provider[]>) => res.data,
      providesTags: ['MyBusinesses'],
    }),

    // One owned business (detail / edit).
    getMyBusiness: builder.query<Provider, string>({
      query: (id) => ({ endpoint: endpoints.myProviderById(id), method: 'get' }),
      transformResponse: (res: ApiEnvelope<Provider>) => res.data,
      providesTags: (_r, _e, id) => [{ type: 'MyBusiness', id }],
    }),

    // Bookings for one owned business (provider dashboard).
    getBusinessBookings: builder.query<ProviderBooking[], string>({
      query: (id) => ({ endpoint: endpoints.myProviderBookings(id), method: 'get' }),
      transformResponse: (res: ApiEnvelope<ProviderBooking[]>) => res.data,
      providesTags: (_r, _e, id) => [{ type: 'MyBusinessBookings', id }],
    }),

    // Every booking across all owned businesses (home dashboard).
    getAllMyBookings: builder.query<DashboardBooking[], void>({
      query: () => ({ endpoint: endpoints.myAllBookings, method: 'get' }),
      transformResponse: (res: ApiEnvelope<DashboardBooking[]>) => res.data,
      providesTags: ['AllBookings'],
    }),

    // ── Store orders (provider management) ────────────────────────────────────
    getMyOrders: builder.query<ProviderOrder[], void>({
      query: () => ({ endpoint: endpoints.myOrders, method: 'get' }),
      transformResponse: (res: ApiEnvelope<ProviderOrder[]>) => res.data,
      providesTags: ['MyOrders'],
    }),

    updateOrderStatus: builder.mutation<
      ProviderOrder,
      { orderId: string; providerId: string; status: OrderStatus; reason?: string }
    >({
      query: ({ orderId, status, reason }) => ({
        endpoint: endpoints.myOrder(orderId),
        method: 'patch',
        data: { status, reason },
      }),
      transformResponse: (res: ApiEnvelope<ProviderOrder>) => res.data,
      // Cancelling restores stock, so refresh the business too.
      invalidatesTags: (_r, _e, { providerId }) => ['MyOrders', 'MyEarnings', { type: 'MyBusiness', id: providerId }],
    }),

    collectOrderPayment: builder.mutation<ProviderOrder, { orderId: string; providerId: string }>({
      query: ({ orderId }) => ({ endpoint: endpoints.myOrderCollect(orderId), method: 'post' }),
      transformResponse: (res: ApiEnvelope<ProviderOrder>) => res.data,
      invalidatesTags: ['MyOrders', 'MyEarnings'],
    }),

    // Provider changes a booking's status (confirm / complete / cancel + reason).
    updateBookingStatus: builder.mutation<
      ProviderBooking,
      { id: string; bookingId: string; status: BookingStatus; reason?: string }
    >({
      query: ({ id, bookingId, status, reason }) => ({
        endpoint: endpoints.myProviderBooking(id, bookingId),
        method: 'patch',
        data: { status, reason },
      }),
      transformResponse: (res: ApiEnvelope<ProviderBooking>) => res.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'MyBusinessBookings', id }, 'AllBookings', 'MyEarnings'],
    }),

    // Provider marks the outstanding cash balance as collected (cash / partial-remaining).
    collectBookingPayment: builder.mutation<
      { bookingId: string; paymentStatus: PaymentStatus; amountPaidMinor: number },
      { id: string; bookingId: string }
    >({
      query: ({ id, bookingId }) => ({
        endpoint: endpoints.myProviderBookingCollect(id, bookingId),
        method: 'post',
      }),
      transformResponse: (
        res: ApiEnvelope<{ bookingId: string; paymentStatus: PaymentStatus; amountPaidMinor: number }>,
      ) => res.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'MyBusinessBookings', id }, 'AllBookings', 'MyEarnings'],
    }),

    // Provider answers a customer's late-cancellation refund request: approve (full refund) or decline.
    decideBookingRefund: builder.mutation<
      ProviderBooking,
      { id: string; bookingId: string; decision: 'APPROVE' | 'DECLINE'; reason?: string }
    >({
      query: ({ id, bookingId, decision, reason }) => ({
        endpoint: endpoints.myProviderBookingRefund(id, bookingId),
        method: 'post',
        data: { decision, reason },
      }),
      transformResponse: (res: ApiEnvelope<ProviderBooking>) => res.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'MyBusinessBookings', id }, 'AllBookings', 'MyEarnings'],
    }),

    // Reviews for one owned business.
    getBusinessReviews: builder.query<BusinessReview[], string>({
      query: (id) => ({ endpoint: endpoints.myProviderReviews(id), method: 'get' }),
      transformResponse: (res: ApiEnvelope<BusinessReview[]>) => res.data,
      providesTags: (_r, _e, id) => [{ type: 'BusinessReviews', id }],
    }),

    // Every review across all of this provider's businesses (global page).
    getAllReviews: builder.query<BusinessReview[], void>({
      query: () => ({ endpoint: endpoints.myAllReviews, method: 'get' }),
      transformResponse: (res: ApiEnvelope<BusinessReview[]>) => res.data,
      providesTags: ['AllReviews'],
    }),

    // Reply to (or clear the reply on) a business review.
    replyToReview: builder.mutation<
      BusinessReview,
      { providerId: string; reviewId: string; reply: string | null }
    >({
      query: ({ providerId, reviewId, reply }) => ({
        endpoint: endpoints.myProviderReviewReply(providerId, reviewId),
        method: 'patch',
        data: { reply },
      }),
      transformResponse: (res: ApiEnvelope<BusinessReview>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'BusinessReviews', id: providerId }, 'AllReviews'],
    }),

    // Every product review across all of this provider's stores (global page).
    getAllProductReviews: builder.query<OwnerProductReview[], void>({
      query: () => ({ endpoint: endpoints.myAllProductReviews, method: 'get' }),
      transformResponse: (res: ApiEnvelope<OwnerProductReview[]>) => res.data,
      providesTags: ['AllProductReviews'],
    }),

    // Reply to (or clear the reply on) a product review.
    replyToProductReview: builder.mutation<
      OwnerProductReview,
      { providerId: string; productId: string; reviewId: string; reply: string | null }
    >({
      query: ({ providerId, productId, reviewId, reply }) => ({
        endpoint: endpoints.myProviderProductReviewReply(providerId, productId, reviewId),
        method: 'patch',
        data: { reply },
      }),
      transformResponse: (res: ApiEnvelope<OwnerProductReview>) => res.data,
      invalidatesTags: ['AllProductReviews'],
    }),

    // Update an owned business.
    updateBusiness: builder.mutation<Provider, { id: string; data: Partial<CreateProviderRequest> }>({
      query: ({ id, data }) => ({ endpoint: endpoints.myProviderById(id), method: 'patch', data }),
      transformResponse: (res: ApiEnvelope<Provider>) => res.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'MyBusiness', id }, 'MyBusinesses'],
    }),

    // After a rejection: send the business back to Saral for another review.
    resubmitBusiness: builder.mutation<Provider, string>({
      query: (id) => ({ endpoint: endpoints.myProviderResubmit(id), method: 'post' }),
      transformResponse: (res: ApiEnvelope<Provider>) => res.data,
      invalidatesTags: (_r, _e, id) => [{ type: 'MyBusiness', id }, 'MyBusinesses'],
    }),

    // Permanently delete an owned business (and all its bookings/reviews/etc).
    deleteBusiness: builder.mutation<{ id: string }, string>({
      query: (id) => ({ endpoint: endpoints.myProviderById(id), method: 'delete' }),
      transformResponse: (res: ApiEnvelope<{ id: string }>) => res.data,
      invalidatesTags: ['MyBusinesses', 'AllBookings'],
    }),

    // Upload a single image (e.g. a product photo) and get its hosted URL.
    uploadImage: builder.mutation<{ url: string }, FormData>({
      query: (formData) => ({ endpoint: endpoints.uploadImage, method: 'post', data: formData }),
      transformResponse: (res: ApiEnvelope<{ url: string }>) => res.data,
    }),

    // Replace the ordered gallery (set cover / remove / reorder photos).
    setBusinessImages: builder.mutation<Provider, { id: string; images: string[] }>({
      query: ({ id, images }) => ({
        endpoint: endpoints.myProviderImages(id),
        method: 'put',
        data: { images },
      }),
      transformResponse: (res: ApiEnvelope<Provider>) => res.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'MyBusiness', id }, 'MyBusinesses'],
    }),

    // Upload gallery images to a specific owned business (multipart/form-data).
    uploadBusinessImages: builder.mutation<Provider, { id: string; formData: FormData }>({
      query: ({ id, formData }) => ({
        endpoint: endpoints.myProviderImages(id),
        method: 'post',
        data: formData,
      }),
      transformResponse: (res: ApiEnvelope<Provider>) => res.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'MyBusiness', id }, 'MyBusinesses'],
    }),

    // ── Services ────────────────────────────────────────────────────────────
    createService: builder.mutation<Service, { providerId: string; data: ServiceInput }>({
      query: ({ providerId, data }) => ({
        endpoint: endpoints.providerServices(providerId),
        method: 'post',
        data,
      }),
      transformResponse: (res: ApiEnvelope<Service>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'MyBusiness', id: providerId }, 'MyBusinesses'],
    }),

    updateService: builder.mutation<
      Service,
      { providerId: string; serviceId: string; data: Partial<ServiceInput> & { isActive?: boolean } }
    >({
      query: ({ providerId, serviceId, data }) => ({
        endpoint: endpoints.providerService(providerId, serviceId),
        method: 'patch',
        data,
      }),
      transformResponse: (res: ApiEnvelope<Service>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'MyBusiness', id: providerId }, 'MyBusinesses'],
    }),

    deleteService: builder.mutation<null, { providerId: string; serviceId: string }>({
      query: ({ providerId, serviceId }) => ({
        endpoint: endpoints.providerService(providerId, serviceId),
        method: 'delete',
      }),
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'MyBusiness', id: providerId }, 'MyBusinesses'],
    }),

    // ── Products (STORE catalog) ──────────────────────────────────────────────
    createProduct: builder.mutation<Product, { providerId: string; data: ProductInput }>({
      query: ({ providerId, data }) => ({
        endpoint: endpoints.providerProducts(providerId),
        method: 'post',
        data,
      }),
      transformResponse: (res: ApiEnvelope<Product>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'MyBusiness', id: providerId }, 'MyBusinesses'],
    }),

    updateProduct: builder.mutation<
      Product,
      { providerId: string; productId: string; data: Partial<ProductInput> & { isActive?: boolean } }
    >({
      query: ({ providerId, productId, data }) => ({
        endpoint: endpoints.providerProduct(providerId, productId),
        method: 'patch',
        data,
      }),
      transformResponse: (res: ApiEnvelope<Product>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'MyBusiness', id: providerId }, 'MyBusinesses'],
    }),

    deleteProduct: builder.mutation<null, { providerId: string; productId: string }>({
      query: ({ providerId, productId }) => ({
        endpoint: endpoints.providerProduct(providerId, productId),
        method: 'delete',
      }),
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'MyBusiness', id: providerId }, 'MyBusinesses'],
    }),

    // Manual stock change (offline sale, restock, damaged/lost) — separate
    // from the full product edit form.
    /** Stock change history for one business, newest first. */
    getStockAdjustments: builder.query<StockAdjustment[], { providerId: string; limit?: number }>({
      query: ({ providerId, limit }) => ({
        endpoint: endpoints.providerStockAdjustments(providerId),
        method: 'get',
        params: limit ? { limit } : undefined,
      }),
      transformResponse: (res: ApiEnvelope<StockAdjustment[]>) => res.data,
      providesTags: (_r, _e, { providerId }) => [{ type: 'StockAdjustments', id: providerId }],
    }),

    adjustProductStock: builder.mutation<
      Product,
      { providerId: string; productId: string; data: AdjustStockInput }
    >({
      query: ({ providerId, productId, data }) => ({
        endpoint: endpoints.providerProductStock(providerId, productId),
        method: 'patch',
        data,
      }),
      transformResponse: (res: ApiEnvelope<Product>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [
        { type: 'MyBusiness', id: providerId },
        'MyBusinesses',
        { type: 'StockAdjustments', id: providerId },
      ],
    }),

    // Quick in/out-of-stock flip for a made-to-order (unlimitedStock) product.
    setProductStockStatus: builder.mutation<
      Product,
      { providerId: string; productId: string; inStock: boolean }
    >({
      query: ({ providerId, productId, inStock }) => ({
        endpoint: endpoints.providerProductAvailability(providerId, productId),
        method: 'patch',
        data: { inStock },
      }),
      transformResponse: (res: ApiEnvelope<Product>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [
        { type: 'MyBusiness', id: providerId },
        'MyBusinesses',
        { type: 'StockAdjustments', id: providerId },
      ],
    }),

    // ── Coupons ───────────────────────────────────────────────────────────────
    getCoupons: builder.query<Coupon[], string>({
      query: (providerId) => ({ endpoint: endpoints.providerCoupons(providerId), method: 'get' }),
      transformResponse: (res: ApiEnvelope<Coupon[]>) => res.data,
      providesTags: (_r, _e, providerId) => [{ type: 'Coupons', id: providerId }],
    }),

    // Every coupon across all of this provider's businesses (global page).
    getAllCoupons: builder.query<Coupon[], void>({
      query: () => ({ endpoint: endpoints.myAllCoupons, method: 'get' }),
      transformResponse: (res: ApiEnvelope<Coupon[]>) => res.data,
      providesTags: ['AllCoupons'],
    }),
    createCoupon: builder.mutation<Coupon, { providerId: string; data: CouponInput }>({
      query: ({ providerId, data }) => ({
        endpoint: endpoints.providerCoupons(providerId),
        method: 'post',
        data,
      }),
      transformResponse: (res: ApiEnvelope<Coupon>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'Coupons', id: providerId }, 'AllCoupons'],
    }),
    updateCoupon: builder.mutation<
      Coupon,
      { providerId: string; couponId: string; data: Partial<CouponInput> }
    >({
      query: ({ providerId, couponId, data }) => ({
        endpoint: endpoints.providerCoupon(providerId, couponId),
        method: 'patch',
        data,
      }),
      transformResponse: (res: ApiEnvelope<Coupon>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'Coupons', id: providerId }, 'AllCoupons'],
    }),
    deleteCoupon: builder.mutation<
      { id: string },
      { providerId: string; couponId: string }
    >({
      query: ({ providerId, couponId }) => ({
        endpoint: endpoints.providerCoupon(providerId, couponId),
        method: 'delete',
      }),
      transformResponse: (res: ApiEnvelope<{ id: string }>) => res.data,
      invalidatesTags: (_r, _e, { providerId }) => [{ type: 'Coupons', id: providerId }, 'AllCoupons'],
    }),

    // Replace the weekly business hours.
    setBusinessHours: builder.mutation<Provider, { id: string; hours: BusinessHour[] }>({
      query: ({ id, hours }) => ({
        endpoint: endpoints.myProviderHours(id),
        method: 'put',
        data: { hours },
      }),
      transformResponse: (res: ApiEnvelope<Provider>) => res.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'MyBusiness', id }, 'MyBusinesses'],
    }),

    // ── Date-specific hour overrides ─────────────────────────────────────────
    getDateHours: builder.query<DateHour[], { id: string; from: string; to: string }>({
      query: ({ id, from, to }) => ({
        endpoint: endpoints.myProviderDateHours(id),
        method: 'get',
        params: { from, to },
      }),
      transformResponse: (res: ApiEnvelope<DateHour[]>) => res.data,
      providesTags: (_r, _e, { id }) => [{ type: 'DateHours', id }],
    }),

    setDateHour: builder.mutation<DateHour, { id: string; data: DateHourInput }>({
      query: ({ id, data }) => ({
        endpoint: endpoints.myProviderDateHours(id),
        method: 'put',
        data,
      }),
      transformResponse: (res: ApiEnvelope<DateHour>) => res.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'DateHours', id }],
    }),

    getMyEarnings: builder.query<Earnings, EarningsParams | void>({
      query: (params) => ({
        endpoint: endpoints.myEarnings,
        method: 'get',
        params: params ?? undefined,
      }),
      transformResponse: (res: ApiEnvelope<Earnings>) => res.data,
      providesTags: ['MyEarnings'],
    }),

    deleteDateHour: builder.mutation<{ date: string }, { id: string; date: string }>({
      query: ({ id, date }) => ({
        endpoint: `${endpoints.myProviderDateHours(id)}/${date}`,
        method: 'delete',
      }),
      transformResponse: (res: ApiEnvelope<{ date: string }>) => res.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'DateHours', id }],
    }),
  }),
});

export const {
  useGetProvidersQuery,
  useLazyGetProvidersQuery,
  useGetProviderByIdQuery,
  useCreateProviderMutation,
  useGetMyBusinessesQuery,
  useGetMyBusinessQuery,
  useGetBusinessBookingsQuery,
  useGetAllMyBookingsQuery,
  useGetMyOrdersQuery,
  useGetAllCouponsQuery,
  useGetAllReviewsQuery,
  useGetAllProductReviewsQuery,
  useReplyToProductReviewMutation,
  useGetMyEarningsQuery,
  useUpdateOrderStatusMutation,
  useCollectOrderPaymentMutation,
  useUpdateBookingStatusMutation,
  useCollectBookingPaymentMutation,
  useDecideBookingRefundMutation,
  useGetBusinessReviewsQuery,
  useReplyToReviewMutation,
  useUpdateBusinessMutation,
  useResubmitBusinessMutation,
  useDeleteBusinessMutation,
  useSetBusinessImagesMutation,
  useUploadImageMutation,
  useUploadBusinessImagesMutation,
  useCreateServiceMutation,
  useUpdateServiceMutation,
  useDeleteServiceMutation,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useGetStockAdjustmentsQuery,
  useAdjustProductStockMutation,
  useSetProductStockStatusMutation,
  useGetCouponsQuery,
  useCreateCouponMutation,
  useUpdateCouponMutation,
  useDeleteCouponMutation,
  useSetBusinessHoursMutation,
  useGetDateHoursQuery,
  useSetDateHourMutation,
  useDeleteDateHourMutation,
} = providerApi;
