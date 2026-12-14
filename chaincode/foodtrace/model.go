package main

const (
	DocTypeBatch   = "foodBatch"
	DocTypeProduct = "foodProduct"

	RoleSupplier  = "SUPPLIER"
	RoleProcessor = "PROCESSOR"
	RoleLogistics = "LOGISTICS"
	RoleRetailer  = "RETAILER"

	BatchCreated      = "CREATED"
	BatchAtProcessor  = "AT_PROCESSOR"
	BatchProcessed    = "PROCESSED"
	BatchInTransit    = "IN_TRANSIT"
	BatchAtRetailer   = "AT_RETAILER"
	BatchOnSale       = "ON_SALE"
	BatchSold         = "SOLD"
	ProductAvailable  = "AVAILABLE"
	ProductSoldStatus = "SOLD"

	StageCreated   = "CREATE_BATCH"
	StageReceive   = "RECEIVE"
	StageProcess   = "PROCESS"
	StageRegister  = "REGISTER_PRODUCT"
	StageShip      = "SHIP"
	StageRetail    = "ARRIVE_RETAIL"
	StageOnSale    = "ON_SALE"
	StageSale      = "SALE"
	StageBatchSold = "BATCH_SOLD"
)

// FoodBatch is the shared state of all products produced from one batch.
type FoodBatch struct {
	DocType         string  `json:"docType"`
	BatchID         string  `json:"batchId"`
	ProductName     string  `json:"productName"`
	Variety         string  `json:"variety"`
	Origin          string  `json:"origin"`
	SupplierMSP     string  `json:"supplierMsp"`
	ProductionDate  string  `json:"productionDate"`
	Quantity        int     `json:"quantity"`
	SoldItemCount   int     `json:"soldItemCount"`
	Unit            string  `json:"unit"`
	CertificateHash string  `json:"certificateHash"`
	MinSafeTempC    float64 `json:"minSafeTempC"`
	MaxSafeTempC    float64 `json:"maxSafeTempC"`
	CurrentStatus   string  `json:"currentStatus"`
	CurrentOwnerMSP string  `json:"currentOwnerMsp"`
	CreatedAt       string  `json:"createdAt"`
	UpdatedAt       string  `json:"updatedAt"`
	LastEventHash   string  `json:"lastEventHash"`
}

// ProductItem represents an individually traceable and sellable item.
type ProductItem struct {
	DocType    string `json:"docType"`
	ProductID  string `json:"productId"`
	BatchID    string `json:"batchId"`
	TraceToken string `json:"traceToken"`
	Status     string `json:"status"`
	CreatedAt  string `json:"createdAt"`
	SoldAt     string `json:"soldAt"`
	SoldByMSP  string `json:"soldByMsp"`
}

// TraceEvent is an append-only record for one supply-chain operation.
type TraceEvent struct {
	EventID           string  `json:"eventId"`
	BatchID           string  `json:"batchId"`
	ProductID         string  `json:"productId"`
	Stage             string  `json:"stage"`
	Action            string  `json:"action"`
	ActorMSP          string  `json:"actorMsp"`
	ActorRole         string  `json:"actorRole"`
	ActorID           string  `json:"actorId"`
	OccurredAt        string  `json:"occurredAt"`
	RecordedAt        string  `json:"recordedAt"`
	Location          string  `json:"location"`
	TemperatureC      float64 `json:"temperatureC"`
	HumidityPercent   float64 `json:"humidityPercent"`
	EnvironmentLogged bool    `json:"environmentLogged"`
	EvidenceHash      string  `json:"evidenceHash"`
	PreviousState     string  `json:"previousState"`
	CurrentState      string  `json:"currentState"`
	PreviousEventHash string  `json:"previousEventHash"`
	TxID              string  `json:"txId"`
	EventHash         string  `json:"eventHash"`
}

// ProductTrace is the consumer-facing trace response for one item.
type ProductTrace struct {
	Product ProductItem  `json:"product"`
	Batch   FoodBatch    `json:"batch"`
	Events  []TraceEvent `json:"events"`
}

// SaleResult contains the changed item, its batch, and sale event.
type SaleResult struct {
	Product ProductItem `json:"product"`
	Batch   FoodBatch   `json:"batch"`
	Event   TraceEvent  `json:"event"`
}
