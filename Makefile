CXX ?= g++
CXXFLAGS ?= -std=c++17 -Wall -Wextra -Wpedantic -O2

BUILD_DIR := build
TARGET := scheduler
TEST_TARGET := $(BUILD_DIR)/test_runner

LIB_SRCS := scheduler.cpp optimizer.cpp display.cpp input.cpp
LIB_OBJS := $(patsubst %.cpp,$(BUILD_DIR)/%.o,$(LIB_SRCS))
MAIN_OBJ := $(BUILD_DIR)/main.o
TEST_OBJ := $(BUILD_DIR)/test_scheduler.o

.PHONY: all run test test-web clean

all: $(TARGET)

$(TARGET): $(MAIN_OBJ) $(LIB_OBJS)
	$(CXX) $(CXXFLAGS) $^ -o $@

$(BUILD_DIR)/%.o: %.cpp | $(BUILD_DIR)
	$(CXX) $(CXXFLAGS) -c $< -o $@

$(TEST_OBJ): tests/test_scheduler.cpp | $(BUILD_DIR)
	$(CXX) $(CXXFLAGS) -I. -c $< -o $@

$(TEST_TARGET): $(TEST_OBJ) $(BUILD_DIR)/scheduler.o $(BUILD_DIR)/optimizer.o $(BUILD_DIR)/display.o $(BUILD_DIR)/input.o
	$(CXX) $(CXXFLAGS) $^ -o $@

$(BUILD_DIR):
	mkdir -p $(BUILD_DIR)

run: $(TARGET)
	./$(TARGET)

test: $(TEST_TARGET)
	./$(TEST_TARGET)

test-web:
	node tests/test_web.mjs

clean:
	rm -rf $(BUILD_DIR) $(TARGET)
